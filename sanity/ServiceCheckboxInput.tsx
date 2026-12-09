"use client";

import { useEffect, useState } from "react";
import { Flex, Stack, Text } from "@sanity/ui";
import { insert, setIfMissing, unset, useClient, type InputProps, type Reference } from "sanity";
import { apiVersion } from "./env";
import { publicDocument } from "./service-projection";

const catalogFilter = `_type == "service" && ${publicDocument}`;
const catalogQuery = `*[${catalogFilter}] | order(coalesce(order, 9999), title, _id){_id,title}`;
type ServiceOption = { _id: string; title: string };
type ServiceReference = Reference & { _key: string };

export function ServiceCheckboxInput(props: InputProps) {
  if (!("onItemMove" in props)) return props.renderDefault(props);
  return <ServiceCheckboxes
    value={props.value as ServiceReference[] | undefined}
    onChange={props.onChange}
    readOnly={props.readOnly}
    id={props.elementProps.id}
  />;
}

function ServiceCheckboxes({ value, onChange, readOnly, id }: Pick<InputProps, "onChange" | "readOnly"> & {
  value?: ServiceReference[];
  id: string;
}) {
  const client = useClient({ apiVersion });
  const [catalog, setCatalog] = useState<ServiceOption[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    const published = client.withConfig({ perspective: "published", useCdn: false });
    const controller = new AbortController();
    let request = 0;
    async function refresh() {
      const current = ++request;
      try {
        const services = await published.fetch<ServiceOption[]>(catalogQuery, {}, { signal: controller.signal });
        if (controller.signal.aborted || current !== request) return;
        setCatalog(services);
        setStatus("ready");
      } catch {
        if (!controller.signal.aborted && current === request) setStatus("error");
      }
    }

    const subscription = published.listen('*[_type == "service"]', {}, { events: ["welcome", "mutation", "reconnect"], visibility: "query", includeResult: false }).subscribe({
      next: () => { void refresh(); },
    });
    window.addEventListener("focus", refresh);
    void refresh();
    return () => {
      controller.abort();
      subscription.unsubscribe();
      window.removeEventListener("focus", refresh);
    };
  }, [client]);

  if (status === "loading") return <Text size={1} role="status">Se încarcă serviciile publicate…</Text>;
  if (status === "error") return <Text size={1} role="alert">Catalogul nu a putut fi încărcat. Revino în această fereastră sau reîncarcă Studio.</Text>;

  const selected = value ?? [];
  const available = new Set(catalog.map(({ _id }) => _id));
  const unavailable = [...new Set(selected.map(({ _ref }) => _ref).filter((id) => !available.has(id)))];
  const options = [...catalog, ...unavailable.map((_id) => ({ _id, title: `Serviciu indisponibil (${_id})` }))];
  if (!options.length) return <Text size={1}>Catalogul nu conține servicii publicate.</Text>;

  return <Stack role="group" id={id} aria-label="Servicii asociate" gap={3}>
    {options.map(({ _id, title }) => {
      const matches = selected.filter(({ _ref }) => _ref === _id);
      return <Flex as="label" align="center" gap={3} key={_id} paddingY={2}>
        <input type="checkbox" checked={matches.length > 0} disabled={readOnly} onChange={(event) => {
          if (event.currentTarget.checked && !matches.length) {
            onChange([setIfMissing([]), insert([{ _type: "reference", _ref: _id, _weak: true, _key: crypto.randomUUID() }], "after", [-1])]);
          } else if (!event.currentTarget.checked) {
            onChange(matches.map(({ _key }) => unset([{ _key }])));
          }
        }} />
        <Text size={1}>{title || _id}</Text>
      </Flex>;
    })}
  </Stack>;
}
