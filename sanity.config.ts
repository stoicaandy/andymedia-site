"use client";

import { defineConfig } from "sanity";
import { structureTool } from "sanity/structure";
import { dataset, projectId } from "./sanity/env";
import { sections } from "./sanity/editorial";
import { schema } from "./sanity/schema";
import { portfolioPath } from "./sanity/portfolio-types";

export default defineConfig({
  title: "ANDYmedia",
  basePath: "/admin",
  projectId: projectId || "unconfigured",
  dataset,
  schema,
  plugins: [structureTool({
    structure: (S) => S.list().title("Conținut editorial").items(
      [
        ...Object.entries(sections).map(([type, section]) =>
          S.documentTypeListItem(type).id(section.path).title(section.title),
        ),
        S.documentTypeListItem("portfolio").id(portfolioPath.slice(1)).title("Portofoliu"),
        S.documentTypeListItem("service").id("servicii").title("Servicii"),
      ],
    ),
  })],
});
