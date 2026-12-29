import { AdminLayout } from "@/components/layout/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Settings, Database, Shield, Mail, Bell, Code } from "lucide-react";

export default function AdminSettings() {
  return (
    <AdminLayout>
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-serif font-bold text-primary mb-2">System Settings</h1>
        <p className="text-muted-foreground">
          Configure platform settings and system preferences
        </p>
      </div>

      {/* Settings Categories */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Database Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-5 w-5" />
              Database
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <p className="font-medium">Database Status</p>
                <p className="text-sm text-muted-foreground">PostgreSQL connection</p>
              </div>
              <span className="text-sm text-green-600 font-medium">Connected</span>
            </div>
            <div className="flex justify-between items-center">
              <div>
                <p className="font-medium">Backup Status</p>
                <p className="text-sm text-muted-foreground">Last backup</p>
              </div>
              <span className="text-sm text-muted-foreground">Not configured</span>
            </div>
            <Button variant="outline" className="w-full" disabled>
              Configure Backups
            </Button>
          </CardContent>
        </Card>

        {/* Security Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Security
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <p className="font-medium">Session Timeout</p>
                <p className="text-sm text-muted-foreground">7 days</p>
              </div>
              <Button variant="ghost" size="sm" disabled>
                Edit
              </Button>
            </div>
            <div className="flex justify-between items-center">
              <div>
                <p className="font-medium">Rate Limiting</p>
                <p className="text-sm text-muted-foreground">100 req/15min</p>
              </div>
              <Button variant="ghost" size="sm" disabled>
                Edit
              </Button>
            </div>
            <Button variant="outline" className="w-full" disabled>
              Security Audit Log
            </Button>
          </CardContent>
        </Card>

        {/* Email Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Email
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <p className="font-medium">Email Provider</p>
                <p className="text-sm text-muted-foreground">Not configured</p>
              </div>
              <Button variant="ghost" size="sm" disabled>
                Setup
              </Button>
            </div>
            <div className="flex justify-between items-center">
              <div>
                <p className="font-medium">Support Email</p>
                <p className="text-sm text-muted-foreground">support@clientdocs.app</p>
              </div>
              <Button variant="ghost" size="sm" disabled>
                Edit
              </Button>
            </div>
            <Button variant="outline" className="w-full" disabled>
              Test Email Configuration
            </Button>
          </CardContent>
        </Card>

        {/* Notification Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              Notifications
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <p className="font-medium">Admin Alerts</p>
                <p className="text-sm text-muted-foreground">New user signups</p>
              </div>
              <Button variant="ghost" size="sm" disabled>
                Configure
              </Button>
            </div>
            <div className="flex justify-between items-center">
              <div>
                <p className="font-medium">Error Notifications</p>
                <p className="text-sm text-muted-foreground">Critical errors only</p>
              </div>
              <Button variant="ghost" size="sm" disabled>
                Configure
              </Button>
            </div>
            <Button variant="outline" className="w-full" disabled>
              Notification Preferences
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* System Information */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Code className="h-5 w-5" />
            System Information
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Platform Version</span>
                <span className="text-sm font-medium">1.0.0</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Node.js Version</span>
                <span className="text-sm font-medium">18.x</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Database Version</span>
                <span className="text-sm font-medium">PostgreSQL 14</span>
              </div>
            </div>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Environment</span>
                <span className="text-sm font-medium">Production</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Uptime</span>
                <span className="text-sm font-medium">99.9%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Last Deploy</span>
                <span className="text-sm font-medium">Today</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Coming Soon Notice */}
      <div className="mt-8 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-lg p-6">
        <h3 className="font-semibold text-amber-900 dark:text-amber-100 mb-2 flex items-center gap-2">
          <Settings className="h-5 w-5" />
          Settings Configuration
        </h3>
        <p className="text-sm text-amber-800 dark:text-amber-200">
          Advanced settings configuration is coming soon. For now, system settings are managed
          through environment variables and the deployment configuration. Refer to the{" "}
          <code className="bg-amber-100 dark:bg-amber-900 px-2 py-1 rounded">
            PRODUCTION_DEPLOYMENT.md
          </code>{" "}
          guide for configuration details.
        </p>
      </div>
    </AdminLayout>
  );
}
