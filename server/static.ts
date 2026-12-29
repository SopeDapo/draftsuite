import express, { type Express } from "express";
import fs from "fs";
import path from "path";
import { pdfToolHtml } from "./pdfToolSeo";

export function serveStatic(app: Express, distPath = path.resolve(__dirname, "public")) {
  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  app.get("/pdf-tools/split", (_req, res) => res.redirect(301, "/pdf-tools/extract"));
  app.get("/pdf-tools/sign", (_req, res) => { res.setHeader("X-Robots-Tag", "noindex"); res.status(410).send("This legacy utility is no longer available."); });
  app.use(express.static(distPath));

  // fall through to index.html if the file doesn't exist
  app.use("/{*path}", (req, res) => {
    const pathname = req.originalUrl.split("?")[0].replace(/\/+$/, "") || "/";
    res.type("html").send(pdfToolHtml(fs.readFileSync(path.resolve(distPath, "index.html"), "utf8"), pathname));
  });
}
