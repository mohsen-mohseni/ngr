/** Fallback for requests outside any locale (the proxy normally prefixes a locale first). */
export default function GlobalNotFound() {
  return (
    <html lang="fa" dir="rtl">
      <body style={{ fontFamily: 'system-ui, sans-serif', display: 'grid', placeItems: 'center', minHeight: '100vh' }}>
        <main style={{ textAlign: 'center' }}>
          <h1>404</h1>
          <p>
            <a href="/fa">صفحه اصلی</a> · <a href="/en">Home</a>
          </p>
        </main>
      </body>
    </html>
  );
}
