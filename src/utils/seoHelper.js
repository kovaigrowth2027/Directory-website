/**
 * Updates document title and meta description for client-side route navigation.
 */
export function setPageSEO({ title, description }) {
  const fullTitle = title
    ? `${title} | KovaiGrowth`
    : 'KovaiGrowth — Coimbatore Business Directory Platform';
  document.title = fullTitle;

  if (description) {
    let metaDesc = document.querySelector('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.setAttribute('name', 'description');
      document.head.appendChild(metaDesc);
    }
    metaDesc.setAttribute('content', description);
  }
}
