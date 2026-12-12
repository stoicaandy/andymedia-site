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
        S.listItem().id("echipamente").title("Echipamente").schemaType("equipment").child(
          S.documentTypeList("equipment").title("Echipamente").defaultOrdering([{ field: "inventoryNumber", direction: "asc" }]),
        ),
        S.listItem().id("echipamente-pe-categorii").title("Echipamente pe categorii").child(
          S.documentTypeList("equipmentCategory").title("Alege categoria").child((categoryId) =>
            S.documentList().title("Echipamente").schemaType("equipment").apiVersion("2025-02-19")
              .filter('_type == "equipment" && category._ref == $categoryId')
              .params({ categoryId }).defaultOrdering([{ field: "inventoryNumber", direction: "asc" }]),
          ),
        ),
        S.documentTypeListItem("equipmentCategory").id("categorii-echipamente").title("Categorii echipamente"),
        S.documentTypeListItem("partner").id("parteneri").title("Parteneri"),
        S.documentTypeListItem("sitePage").id("texte-pagini").title("Texte pagini"),
      ],
    ),
  })],
});
