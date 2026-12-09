"use client";

import { defineConfig } from "sanity";
import { structureTool } from "sanity/structure";
import { dataset, projectId } from "./sanity/env";
import { sections } from "./sanity/editorial";
import { schema } from "./sanity/schema";

export default defineConfig({
  title: "ANDYmedia",
  basePath: "/admin",
  projectId: projectId || "unconfigured",
  dataset,
  schema,
  plugins: [structureTool({
    structure: (S) => S.list().title("Conținut editorial").items(
      Object.entries(sections).map(([type, section]) =>
        S.documentTypeListItem(type).id(section.path).title(section.title),
      ),
    ),
  })],
});
