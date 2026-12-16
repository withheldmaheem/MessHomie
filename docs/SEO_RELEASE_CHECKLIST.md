# MessHomie SEO release checklist

This repository emits canonical metadata, Open Graph/Twitter metadata, and English/Bengali landing-page alternates.

## Production origin

The current production origin fallback is `https://messhomie.vercel.app`. If the public domain changes, set the same origin in the Vercel Production environment:

- `NEXT_PUBLIC_SITE_URL=https://messhomie.vercel.app`

The value must be an origin only: scheme + host, without a trailing path.

## Google Search Console

The application already emits Google's verification meta tag when this variable is present:

- `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION=<verification-token>`

To finish ownership verification:

1. Add the production property `https://messhomie.vercel.app` in Google Search Console.
2. Choose the HTML tag verification method and copy only the `content` token (not the full meta tag).
3. Add `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` to the Vercel Production environment.
4. Redeploy through the approved manual deployment workflow.
5. In Search Console, click Verify and confirm the property is verified.

Do not commit the verification token to this repository. DNS verification is also acceptable, but the DNS TXT record must be created by the domain's DNS administrator.

## Public routes

- English landing: `/`
- Bengali landing: `/bn`
- Features: `/features`
- Help: `/help`

Private `/app/*` and `/auth/*` routes remain noindex. Noindex is not access control; Supabase authentication, authorization and RLS remain the security boundary.

## Deferred by request

Sitemap generation and sitemap submission are intentionally deferred. Do not treat sitemap work as complete until it is explicitly reopened.
