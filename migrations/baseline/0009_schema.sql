-- Schema-only pre-commercial baseline reconciled from read-only R1 production export; contains no records.
--
-- PostgreSQL database dump
--

-- Dumped from database version 16.1
-- Dumped by pg_dump version 16.1

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

-- *not* creating schema, since initdb creates it


--
-- Name: cl2_enforce_free_limits(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cl2_enforce_free_limits() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
 PERFORM 1 FROM users WHERE id=NEW.user_id FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM subscriptions WHERE user_id=NEW.user_id
  AND tier IN ('pro_monthly','pro_yearly') AND status IN ('active','cancelled') AND current_period_end>now()) THEN
  IF TG_TABLE_NAME='tracked_documents' THEN
   IF (SELECT count(*) FROM tracked_documents WHERE user_id=NEW.user_id)>=10 THEN
    RAISE EXCEPTION 'Free plan allows ten tracked documents; existing records remain accessible.' USING ERRCODE='P0001';
   END IF;
  ELSE
   IF NEW.is_completed=false AND (SELECT count(*) FROM reminders WHERE user_id=NEW.user_id AND is_completed=false AND id<>NEW.id)>=5 THEN
    RAISE EXCEPTION 'Free plan allows five active reminders.' USING ERRCODE='P0001';
   END IF;
  END IF;
 END IF;
 RETURN NEW;
END; $$;


--
-- Name: clientdocs_enforce_account_owner(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.clientdocs_enforce_account_owner() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.user_id IS DISTINCT FROM (SELECT owner_user_id FROM accounts WHERE id = NEW.account_id) THEN
    RAISE EXCEPTION 'user_id/account_id ownership divergence';
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: esign_deny_update(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.esign_deny_update() RETURNS trigger
    LANGUAGE plpgsql
    AS $$ BEGIN RAISE EXCEPTION 'Signature evidence is immutable'; END $$;


--
-- Name: esign_evidence_delete(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.esign_evidence_delete() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM esign_requests WHERE id=OLD.request_id) THEN RAISE EXCEPTION 'Signature evidence is append-only'; END IF;
 RETURN OLD;
END $$;


--
-- Name: esign_frozen_fields(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.esign_frozen_fields() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE state varchar; rid varchar;
BEGIN
 rid := CASE WHEN TG_OP='DELETE' THEN OLD.request_id ELSE NEW.request_id END;
 SELECT status INTO state FROM esign_requests WHERE id=rid;
 IF state IS NOT NULL AND state<>'draft' THEN RAISE EXCEPTION 'Sent signature fields are immutable'; END IF;
 RETURN CASE WHEN TG_OP='DELETE' THEN OLD ELSE NEW END;
END $$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: account_storage_objects; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.account_storage_objects (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    account_id character varying NOT NULL,
    provider text NOT NULL,
    storage_key text NOT NULL,
    bytes bigint,
    state text DEFAULT 'stored'::text NOT NULL,
    expires_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT account_storage_objects_bytes_check CHECK (((bytes IS NULL) OR (bytes >= 0))),
    CONSTRAINT account_storage_objects_state_check CHECK ((state = ANY (ARRAY['reserved'::text, 'stored'::text, 'uncertain'::text])))
);


--
-- Name: accounts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.accounts (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    owner_user_id character varying NOT NULL,
    name text DEFAULT 'My Business'::text NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: background_jobs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.background_jobs (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    account_id character varying NOT NULL,
    job_type text NOT NULL,
    entity_type text NOT NULL,
    entity_id character varying NOT NULL,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    run_at timestamp without time zone DEFAULT now() NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    locked_at timestamp without time zone,
    lease_expires_at timestamp without time zone,
    idempotency_key text NOT NULL,
    last_error text,
    completed_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    CONSTRAINT background_jobs_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'processing'::text, 'completed'::text, 'failed'::text])))
);


--
-- Name: billing_number_counters; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.billing_number_counters (
    user_id character varying NOT NULL,
    document_type text NOT NULL,
    last_number integer DEFAULT 0 NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    account_id character varying NOT NULL
);


--
-- Name: business_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.business_events (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    account_id character varying NOT NULL,
    actor_type text NOT NULL,
    actor_id character varying,
    entity_type text NOT NULL,
    entity_id character varying NOT NULL,
    event_name text NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    correlation_id character varying,
    occurred_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: business_profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.business_profiles (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    user_id character varying NOT NULL,
    business_name text DEFAULT ''::text NOT NULL,
    logo text,
    email text,
    phone text,
    website text,
    address text,
    default_currency text DEFAULT 'USD'::text NOT NULL,
    tax_identifier text,
    default_payment_terms text,
    accent_color text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    account_id character varying NOT NULL
);


--
-- Name: clients; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clients (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    user_id character varying NOT NULL,
    name text NOT NULL,
    email text,
    phone text,
    address text,
    company text,
    notes text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    account_id character varying NOT NULL
);


--
-- Name: document_request_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.document_request_items (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    request_id character varying NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    label text NOT NULL,
    instructions text,
    required boolean DEFAULT true NOT NULL,
    response_type text NOT NULL,
    status text DEFAULT 'missing'::text NOT NULL,
    text_response text,
    url_response text,
    storage_key text,
    original_filename text,
    mime_type text,
    file_size integer,
    submitted_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    storage_provider text,
    storage_deleted_at timestamp without time zone
);


--
-- Name: document_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.document_requests (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    user_id character varying NOT NULL,
    client_id character varying NOT NULL,
    title text NOT NULL,
    instructions text,
    status text DEFAULT 'draft'::text NOT NULL,
    due_date timestamp without time zone,
    token_hash text,
    token_encrypted text,
    token_expires_at timestamp without time zone,
    sent_at timestamp without time zone,
    completed_at timestamp without time zone,
    cancelled_at timestamp without time zone,
    reminder_count integer DEFAULT 0 NOT NULL,
    last_reminder_at timestamp without time zone,
    next_reminder_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    account_id character varying NOT NULL,
    delivery_version integer DEFAULT 0 NOT NULL,
    last_delivery_queued_at timestamp without time zone
);


--
-- Name: esign_completed; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.esign_completed (
    request_id character varying NOT NULL,
    provider character varying NOT NULL,
    storage_key character varying NOT NULL,
    certificate_provider character varying NOT NULL,
    certificate_key character varying NOT NULL,
    source_hash character varying(64) NOT NULL,
    final_hash character varying(64) NOT NULL,
    finalized_at timestamp with time zone NOT NULL
);


--
-- Name: esign_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.esign_events (
    id bigint NOT NULL,
    request_id character varying NOT NULL,
    recipient_id character varying,
    event_name character varying NOT NULL,
    evidence jsonb DEFAULT '{}'::jsonb NOT NULL,
    occurred_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: esign_events_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.esign_events_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: esign_events_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.esign_events_id_seq OWNED BY public.esign_events.id;


--
-- Name: esign_fields; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.esign_fields (
    id character varying NOT NULL,
    request_id character varying NOT NULL,
    recipient_id character varying NOT NULL,
    definition jsonb NOT NULL
);


--
-- Name: esign_recipients; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.esign_recipients (
    id character varying NOT NULL,
    request_id character varying NOT NULL,
    name character varying(120) NOT NULL,
    email character varying(254) NOT NULL,
    is_sender boolean DEFAULT false NOT NULL,
    status character varying DEFAULT 'pending'::character varying NOT NULL,
    token_hash character varying(64),
    token_encrypted text,
    token_expires_at timestamp with time zone,
    delivery_version integer DEFAULT 0 NOT NULL,
    queued_at timestamp with time zone,
    viewed_at timestamp with time zone,
    consented_at timestamp with time zone,
    completed_at timestamp with time zone,
    CONSTRAINT esign_recipients_status_check CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'completed'::character varying])::text[])))
);


--
-- Name: esign_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.esign_requests (
    id character varying NOT NULL,
    account_id character varying NOT NULL,
    created_by character varying NOT NULL,
    client_id character varying,
    title character varying(200) NOT NULL,
    status character varying DEFAULT 'draft'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    sent_at timestamp with time zone,
    completed_at timestamp with time zone,
    expires_at timestamp with time zone DEFAULT (now() + '30 days'::interval) NOT NULL,
    CONSTRAINT esign_requests_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'sent'::character varying, 'in_progress'::character varying, 'completed'::character varying, 'cancelled'::character varying, 'expired'::character varying])::text[])))
);


--
-- Name: esign_sources; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.esign_sources (
    id character varying NOT NULL,
    request_id character varying NOT NULL,
    provider character varying NOT NULL,
    storage_key character varying NOT NULL,
    source_hash character varying(64) NOT NULL,
    pages jsonb NOT NULL
);


--
-- Name: esign_values; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.esign_values (
    request_id character varying NOT NULL,
    recipient_id character varying NOT NULL,
    field_id character varying NOT NULL,
    value jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: export_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.export_logs (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    user_id character varying NOT NULL,
    template_type text NOT NULL,
    export_date timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: pending_payments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pending_payments (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    user_id character varying NOT NULL,
    payment_reference text NOT NULL,
    transaction_hash text,
    plan text NOT NULL,
    amount integer NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    approved_by character varying,
    approved_at timestamp without time zone,
    rejection_reason text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    method text,
    recipient text,
    expires_at timestamp without time zone,
    verification jsonb,
    history jsonb DEFAULT '[]'::jsonb NOT NULL
);


--
-- Name: reminders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.reminders (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    user_id character varying NOT NULL,
    document_id character varying NOT NULL,
    reminder_date timestamp without time zone NOT NULL,
    message text,
    is_completed boolean DEFAULT false NOT NULL,
    completed_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    sent_at timestamp without time zone,
    account_id character varying NOT NULL
);


--
-- Name: session; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.session (
    sid character varying NOT NULL,
    sess json NOT NULL,
    expire timestamp(6) without time zone NOT NULL
);


--
-- Name: signature_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.signature_requests (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    user_id character varying NOT NULL,
    document_id character varying NOT NULL,
    recipient_name text NOT NULL,
    recipient_email text NOT NULL,
    signing_token text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    signed_at timestamp without time zone,
    signature_data text,
    document_data text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    expires_at timestamp without time zone
);


--
-- Name: subscription_notice_deliveries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.subscription_notice_deliveries (
    idempotency_key text NOT NULL,
    status text NOT NULL,
    sent_at timestamp with time zone,
    last_error text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT subscription_notice_deliveries_status_check CHECK ((status = ANY (ARRAY['sending'::text, 'sent'::text, 'uncertain'::text])))
);


--
-- Name: subscription_notification_preferences; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.subscription_notification_preferences (
    user_id character varying NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: subscription_payment_claims; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.subscription_payment_claims (
    reference text NOT NULL
);


--
-- Name: subscriptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.subscriptions (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    user_id character varying NOT NULL,
    tier text NOT NULL,
    status text NOT NULL,
    stripe_customer_id text,
    stripe_subscription_id text,
    current_period_start timestamp without time zone,
    current_period_end timestamp without time zone,
    cancel_at_period_end boolean DEFAULT false,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: tracked_documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tracked_documents (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    user_id character varying NOT NULL,
    template_type text NOT NULL,
    title text NOT NULL,
    client_name text,
    amount text,
    status text DEFAULT 'draft'::text NOT NULL,
    due_date timestamp without time zone,
    completed_at timestamp without time zone,
    metadata text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    paid_at timestamp without time zone,
    payment_method text,
    payment_reference text,
    payment_notes text,
    client_id character varying,
    tracking_token text,
    view_count integer DEFAULT 0 NOT NULL,
    first_viewed_at timestamp without time zone,
    last_viewed_at timestamp without time zone,
    content jsonb,
    document_number text,
    source_document_id character varying,
    finalized_at timestamp without time zone,
    account_id character varying NOT NULL,
    content_schema_version integer DEFAULT 1 NOT NULL,
    amount_minor bigint,
    currency text,
    CONSTRAINT tracked_documents_amount_minor_nonnegative CHECK (((amount_minor IS NULL) OR (amount_minor >= 0)))
);


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    username text,
    password text,
    email text NOT NULL,
    google_id text,
    avatar text,
    display_name text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    subscription_tier text DEFAULT 'free'::text NOT NULL,
    subscription_status text DEFAULT 'active'::text NOT NULL,
    role text DEFAULT 'user'::text NOT NULL,
    reset_password_token text,
    reset_password_expires timestamp without time zone
);


--
-- Name: esign_events id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.esign_events ALTER COLUMN id SET DEFAULT nextval('public.esign_events_id_seq'::regclass);


--
-- Name: account_storage_objects account_storage_objects_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account_storage_objects
    ADD CONSTRAINT account_storage_objects_pkey PRIMARY KEY (id);


--
-- Name: account_storage_objects account_storage_objects_provider_storage_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account_storage_objects
    ADD CONSTRAINT account_storage_objects_provider_storage_key_key UNIQUE (provider, storage_key);


--
-- Name: accounts accounts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_pkey PRIMARY KEY (id);


--
-- Name: background_jobs background_jobs_idempotency_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.background_jobs
    ADD CONSTRAINT background_jobs_idempotency_key_key UNIQUE (idempotency_key);


--
-- Name: background_jobs background_jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.background_jobs
    ADD CONSTRAINT background_jobs_pkey PRIMARY KEY (id);


--
-- Name: billing_number_counters billing_number_counters_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.billing_number_counters
    ADD CONSTRAINT billing_number_counters_pkey PRIMARY KEY (account_id, document_type);


--
-- Name: business_events business_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.business_events
    ADD CONSTRAINT business_events_pkey PRIMARY KEY (id);


--
-- Name: business_profiles business_profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.business_profiles
    ADD CONSTRAINT business_profiles_pkey PRIMARY KEY (id);


--
-- Name: clients clients_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clients
    ADD CONSTRAINT clients_pkey PRIMARY KEY (id);


--
-- Name: document_request_items document_request_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_request_items
    ADD CONSTRAINT document_request_items_pkey PRIMARY KEY (id);


--
-- Name: document_request_items document_request_items_response_type_check; Type: CHECK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE public.document_request_items
    ADD CONSTRAINT document_request_items_response_type_check CHECK ((response_type = ANY (ARRAY['file'::text, 'text'::text, 'url'::text]))) NOT VALID;


--
-- Name: document_request_items document_request_items_status_check; Type: CHECK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE public.document_request_items
    ADD CONSTRAINT document_request_items_status_check CHECK ((status = ANY (ARRAY['missing'::text, 'complete'::text]))) NOT VALID;


--
-- Name: document_requests document_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_requests
    ADD CONSTRAINT document_requests_pkey PRIMARY KEY (id);


--
-- Name: document_requests document_requests_status_check; Type: CHECK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE public.document_requests
    ADD CONSTRAINT document_requests_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'sent'::text, 'in_progress'::text, 'complete'::text, 'overdue'::text, 'cancelled'::text]))) NOT VALID;


--
-- Name: document_requests document_requests_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_requests
    ADD CONSTRAINT document_requests_token_hash_key UNIQUE (token_hash);


--
-- Name: esign_completed esign_completed_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.esign_completed
    ADD CONSTRAINT esign_completed_pkey PRIMARY KEY (request_id);


--
-- Name: esign_events esign_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.esign_events
    ADD CONSTRAINT esign_events_pkey PRIMARY KEY (id);


--
-- Name: esign_fields esign_fields_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.esign_fields
    ADD CONSTRAINT esign_fields_pkey PRIMARY KEY (id);


--
-- Name: esign_fields esign_fields_request_id_recipient_id_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.esign_fields
    ADD CONSTRAINT esign_fields_request_id_recipient_id_id_key UNIQUE (request_id, recipient_id, id);


--
-- Name: esign_recipients esign_recipients_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.esign_recipients
    ADD CONSTRAINT esign_recipients_pkey PRIMARY KEY (id);


--
-- Name: esign_recipients esign_recipients_request_id_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.esign_recipients
    ADD CONSTRAINT esign_recipients_request_id_id_key UNIQUE (request_id, id);


--
-- Name: esign_recipients esign_recipients_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.esign_recipients
    ADD CONSTRAINT esign_recipients_token_hash_key UNIQUE (token_hash);


--
-- Name: esign_requests esign_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.esign_requests
    ADD CONSTRAINT esign_requests_pkey PRIMARY KEY (id);


--
-- Name: esign_sources esign_sources_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.esign_sources
    ADD CONSTRAINT esign_sources_pkey PRIMARY KEY (id);


--
-- Name: esign_sources esign_sources_request_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.esign_sources
    ADD CONSTRAINT esign_sources_request_id_key UNIQUE (request_id);


--
-- Name: esign_values esign_values_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.esign_values
    ADD CONSTRAINT esign_values_pkey PRIMARY KEY (field_id);


--
-- Name: export_logs export_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.export_logs
    ADD CONSTRAINT export_logs_pkey PRIMARY KEY (id);


--
-- Name: pending_payments pending_payments_payment_reference_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pending_payments
    ADD CONSTRAINT pending_payments_payment_reference_unique UNIQUE (payment_reference);


--
-- Name: pending_payments pending_payments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pending_payments
    ADD CONSTRAINT pending_payments_pkey PRIMARY KEY (id);


--
-- Name: reminders reminders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reminders
    ADD CONSTRAINT reminders_pkey PRIMARY KEY (id);


--
-- Name: session session_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session
    ADD CONSTRAINT session_pkey PRIMARY KEY (sid);


--
-- Name: signature_requests signature_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.signature_requests
    ADD CONSTRAINT signature_requests_pkey PRIMARY KEY (id);


--
-- Name: signature_requests signature_requests_signing_token_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.signature_requests
    ADD CONSTRAINT signature_requests_signing_token_unique UNIQUE (signing_token);


--
-- Name: subscription_notice_deliveries subscription_notice_deliveries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subscription_notice_deliveries
    ADD CONSTRAINT subscription_notice_deliveries_pkey PRIMARY KEY (idempotency_key);


--
-- Name: subscription_notification_preferences subscription_notification_preferences_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subscription_notification_preferences
    ADD CONSTRAINT subscription_notification_preferences_pkey PRIMARY KEY (user_id);


--
-- Name: subscription_payment_claims subscription_payment_claims_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subscription_payment_claims
    ADD CONSTRAINT subscription_payment_claims_pkey PRIMARY KEY (reference);


--
-- Name: subscriptions subscriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subscriptions
    ADD CONSTRAINT subscriptions_pkey PRIMARY KEY (id);


--
-- Name: tracked_documents tracked_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tracked_documents
    ADD CONSTRAINT tracked_documents_pkey PRIMARY KEY (id);


--
-- Name: tracked_documents tracked_documents_tracking_token_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tracked_documents
    ADD CONSTRAINT tracked_documents_tracking_token_unique UNIQUE (tracking_token);


--
-- Name: users users_email_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_unique UNIQUE (email);


--
-- Name: users users_google_id_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_google_id_unique UNIQUE (google_id);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: IDX_session_expire; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX "IDX_session_expire" ON public.session USING btree (expire);


--
-- Name: account_storage_account_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX account_storage_account_idx ON public.account_storage_objects USING btree (account_id);


--
-- Name: accounts_owner_user_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX accounts_owner_user_unique ON public.accounts USING btree (owner_user_id);


--
-- Name: background_jobs_due_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX background_jobs_due_idx ON public.background_jobs USING btree (status, run_at);


--
-- Name: business_events_entity_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX business_events_entity_idx ON public.business_events USING btree (account_id, entity_type, entity_id, occurred_at);


--
-- Name: business_profiles_account_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX business_profiles_account_unique ON public.business_profiles USING btree (account_id);


--
-- Name: cl2_subscription_user_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX cl2_subscription_user_unique ON public.subscriptions USING btree (user_id);


--
-- Name: cl2_transaction_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX cl2_transaction_unique ON public.pending_payments USING btree (lower(transaction_hash)) WHERE (transaction_hash IS NOT NULL);


--
-- Name: document_request_items_request_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX document_request_items_request_idx ON public.document_request_items USING btree (request_id, "position");


--
-- Name: document_requests_account_delivery_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX document_requests_account_delivery_idx ON public.document_requests USING btree (account_id, id, delivery_version);


--
-- Name: document_requests_account_updated_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX document_requests_account_updated_idx ON public.document_requests USING btree (account_id, updated_at);


--
-- Name: document_requests_reminder_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX document_requests_reminder_idx ON public.document_requests USING btree (status, next_reminder_at);


--
-- Name: document_requests_user_updated_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX document_requests_user_updated_idx ON public.document_requests USING btree (user_id, updated_at);


--
-- Name: esign_account_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX esign_account_idx ON public.esign_requests USING btree (account_id, created_at);


--
-- Name: tracked_documents_account_type_number_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX tracked_documents_account_type_number_unique ON public.tracked_documents USING btree (account_id, template_type, document_number);


--
-- Name: tracked_documents_account_updated_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX tracked_documents_account_updated_idx ON public.tracked_documents USING btree (account_id, updated_at);


--
-- Name: tracked_documents_source_type_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX tracked_documents_source_type_unique ON public.tracked_documents USING btree (account_id, source_document_id, template_type) WHERE (source_document_id IS NOT NULL);


--
-- Name: tracked_documents_user_updated_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX tracked_documents_user_updated_idx ON public.tracked_documents USING btree (user_id, updated_at);


--
-- Name: tracked_documents cl2_document_limit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER cl2_document_limit BEFORE INSERT ON public.tracked_documents FOR EACH ROW EXECUTE FUNCTION public.cl2_enforce_free_limits();


--
-- Name: reminders cl2_reminder_limit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER cl2_reminder_limit BEFORE INSERT OR UPDATE OF is_completed ON public.reminders FOR EACH ROW EXECUTE FUNCTION public.cl2_enforce_free_limits();


--
-- Name: billing_number_counters enforce_account_owner; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER enforce_account_owner BEFORE INSERT OR UPDATE OF user_id, account_id ON public.billing_number_counters FOR EACH ROW EXECUTE FUNCTION public.clientdocs_enforce_account_owner();


--
-- Name: business_profiles enforce_account_owner; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER enforce_account_owner BEFORE INSERT OR UPDATE OF user_id, account_id ON public.business_profiles FOR EACH ROW EXECUTE FUNCTION public.clientdocs_enforce_account_owner();


--
-- Name: clients enforce_account_owner; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER enforce_account_owner BEFORE INSERT OR UPDATE OF user_id, account_id ON public.clients FOR EACH ROW EXECUTE FUNCTION public.clientdocs_enforce_account_owner();


--
-- Name: document_requests enforce_account_owner; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER enforce_account_owner BEFORE INSERT OR UPDATE OF user_id, account_id ON public.document_requests FOR EACH ROW EXECUTE FUNCTION public.clientdocs_enforce_account_owner();


--
-- Name: reminders enforce_account_owner; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER enforce_account_owner BEFORE INSERT OR UPDATE OF user_id, account_id ON public.reminders FOR EACH ROW EXECUTE FUNCTION public.clientdocs_enforce_account_owner();


--
-- Name: tracked_documents enforce_account_owner; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER enforce_account_owner BEFORE INSERT OR UPDATE OF user_id, account_id ON public.tracked_documents FOR EACH ROW EXECUTE FUNCTION public.clientdocs_enforce_account_owner();


--
-- Name: esign_completed esign_completed_immutable; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER esign_completed_immutable BEFORE UPDATE ON public.esign_completed FOR EACH ROW EXECUTE FUNCTION public.esign_deny_update();


--
-- Name: esign_completed esign_completed_no_delete; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER esign_completed_no_delete BEFORE DELETE ON public.esign_completed FOR EACH ROW EXECUTE FUNCTION public.esign_evidence_delete();


--
-- Name: esign_events esign_event_immutable; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER esign_event_immutable BEFORE UPDATE ON public.esign_events FOR EACH ROW EXECUTE FUNCTION public.esign_deny_update();


--
-- Name: esign_events esign_events_append_only; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER esign_events_append_only BEFORE DELETE ON public.esign_events FOR EACH ROW EXECUTE FUNCTION public.esign_evidence_delete();


--
-- Name: esign_fields esign_fields_frozen; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER esign_fields_frozen BEFORE INSERT OR DELETE OR UPDATE ON public.esign_fields FOR EACH ROW EXECUTE FUNCTION public.esign_frozen_fields();


--
-- Name: esign_sources esign_source_immutable; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER esign_source_immutable BEFORE UPDATE ON public.esign_sources FOR EACH ROW EXECUTE FUNCTION public.esign_deny_update();


--
-- Name: esign_sources esign_source_no_delete; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER esign_source_no_delete BEFORE DELETE ON public.esign_sources FOR EACH ROW EXECUTE FUNCTION public.esign_evidence_delete();


--
-- Name: esign_values esign_value_immutable; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER esign_value_immutable BEFORE UPDATE ON public.esign_values FOR EACH ROW EXECUTE FUNCTION public.esign_deny_update();


--
-- Name: account_storage_objects account_storage_objects_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account_storage_objects
    ADD CONSTRAINT account_storage_objects_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE;


--
-- Name: accounts accounts_owner_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.accounts
    ADD CONSTRAINT accounts_owner_user_id_fkey FOREIGN KEY (owner_user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: background_jobs background_jobs_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.background_jobs
    ADD CONSTRAINT background_jobs_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE;


--
-- Name: billing_number_counters billing_number_counters_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.billing_number_counters
    ADD CONSTRAINT billing_number_counters_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE;


--
-- Name: billing_number_counters billing_number_counters_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.billing_number_counters
    ADD CONSTRAINT billing_number_counters_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: business_events business_events_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.business_events
    ADD CONSTRAINT business_events_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE;


--
-- Name: business_profiles business_profiles_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.business_profiles
    ADD CONSTRAINT business_profiles_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE;


--
-- Name: business_profiles business_profiles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.business_profiles
    ADD CONSTRAINT business_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: clients clients_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clients
    ADD CONSTRAINT clients_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE;


--
-- Name: clients clients_user_id_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clients
    ADD CONSTRAINT clients_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: document_request_items document_request_items_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_request_items
    ADD CONSTRAINT document_request_items_request_id_fkey FOREIGN KEY (request_id) REFERENCES public.document_requests(id) ON DELETE CASCADE;


--
-- Name: document_requests document_requests_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_requests
    ADD CONSTRAINT document_requests_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE;


--
-- Name: document_requests document_requests_client_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_requests
    ADD CONSTRAINT document_requests_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.clients(id) ON DELETE CASCADE;


--
-- Name: document_requests document_requests_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_requests
    ADD CONSTRAINT document_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: esign_completed esign_completed_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.esign_completed
    ADD CONSTRAINT esign_completed_request_id_fkey FOREIGN KEY (request_id) REFERENCES public.esign_requests(id) ON DELETE CASCADE;


--
-- Name: esign_events esign_events_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.esign_events
    ADD CONSTRAINT esign_events_request_id_fkey FOREIGN KEY (request_id) REFERENCES public.esign_requests(id) ON DELETE CASCADE;


--
-- Name: esign_fields esign_fields_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.esign_fields
    ADD CONSTRAINT esign_fields_request_id_fkey FOREIGN KEY (request_id) REFERENCES public.esign_requests(id) ON DELETE CASCADE;


--
-- Name: esign_fields esign_fields_request_id_recipient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.esign_fields
    ADD CONSTRAINT esign_fields_request_id_recipient_id_fkey FOREIGN KEY (request_id, recipient_id) REFERENCES public.esign_recipients(request_id, id) ON DELETE CASCADE;


--
-- Name: esign_recipients esign_recipients_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.esign_recipients
    ADD CONSTRAINT esign_recipients_request_id_fkey FOREIGN KEY (request_id) REFERENCES public.esign_requests(id) ON DELETE CASCADE;


--
-- Name: esign_requests esign_requests_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.esign_requests
    ADD CONSTRAINT esign_requests_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE;


--
-- Name: esign_requests esign_requests_client_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.esign_requests
    ADD CONSTRAINT esign_requests_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.clients(id) ON DELETE SET NULL;


--
-- Name: esign_requests esign_requests_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.esign_requests
    ADD CONSTRAINT esign_requests_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: esign_sources esign_sources_request_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.esign_sources
    ADD CONSTRAINT esign_sources_request_id_fkey FOREIGN KEY (request_id) REFERENCES public.esign_requests(id) ON DELETE CASCADE;


--
-- Name: esign_values esign_values_request_id_recipient_id_field_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.esign_values
    ADD CONSTRAINT esign_values_request_id_recipient_id_field_id_fkey FOREIGN KEY (request_id, recipient_id, field_id) REFERENCES public.esign_fields(request_id, recipient_id, id) ON DELETE CASCADE;


--
-- Name: export_logs export_logs_user_id_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.export_logs
    ADD CONSTRAINT export_logs_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: pending_payments pending_payments_approved_by_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pending_payments
    ADD CONSTRAINT pending_payments_approved_by_users_id_fk FOREIGN KEY (approved_by) REFERENCES public.users(id);


--
-- Name: pending_payments pending_payments_user_id_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pending_payments
    ADD CONSTRAINT pending_payments_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: reminders reminders_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reminders
    ADD CONSTRAINT reminders_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE;


--
-- Name: reminders reminders_document_id_tracked_documents_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reminders
    ADD CONSTRAINT reminders_document_id_tracked_documents_id_fk FOREIGN KEY (document_id) REFERENCES public.tracked_documents(id) ON DELETE CASCADE;


--
-- Name: reminders reminders_user_id_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reminders
    ADD CONSTRAINT reminders_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: signature_requests signature_requests_document_id_tracked_documents_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.signature_requests
    ADD CONSTRAINT signature_requests_document_id_tracked_documents_id_fk FOREIGN KEY (document_id) REFERENCES public.tracked_documents(id) ON DELETE CASCADE;


--
-- Name: signature_requests signature_requests_user_id_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.signature_requests
    ADD CONSTRAINT signature_requests_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: subscription_notification_preferences subscription_notification_preferences_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subscription_notification_preferences
    ADD CONSTRAINT subscription_notification_preferences_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: subscriptions subscriptions_user_id_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subscriptions
    ADD CONSTRAINT subscriptions_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: tracked_documents tracked_documents_account_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tracked_documents
    ADD CONSTRAINT tracked_documents_account_id_fkey FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE;


--
-- Name: tracked_documents tracked_documents_client_id_clients_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tracked_documents
    ADD CONSTRAINT tracked_documents_client_id_clients_id_fk FOREIGN KEY (client_id) REFERENCES public.clients(id) ON DELETE SET NULL;


--
-- Name: tracked_documents tracked_documents_source_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tracked_documents
    ADD CONSTRAINT tracked_documents_source_fk FOREIGN KEY (source_document_id) REFERENCES public.tracked_documents(id) ON DELETE RESTRICT;


--
-- Name: tracked_documents tracked_documents_user_id_users_id_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tracked_documents
    ADD CONSTRAINT tracked_documents_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--


SET search_path TO public;
