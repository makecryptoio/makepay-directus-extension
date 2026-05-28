# Setup

1. Install `directus-extension-makepay`.
2. Set MakePay environment variables in the Directus server.
3. Restart Directus so it loads the endpoint extension.
4. Protect payment-link creation endpoints using Directus auth, a gateway, or a
   reverse proxy.
5. Configure MakePay webhook delivery to `/makepay/webhooks`.

The endpoint extension is server-side only, so MakePay key secrets are never
sent to Directus Studio browser code.
