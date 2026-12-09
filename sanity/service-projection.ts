export const publicDocument = '!(_id in path("drafts.**")) && !(_id in path("versions.**")) && archived != true';

export const serviceLinksProjection = `"serviceLinks": (serviceRefs[]->)[_type == "service" && ${publicDocument} && defined(slug.current)]{
  "id": _id, "anchor": slug.current, title
}`;
