---
title: "S3, CloudFront & WAF"
date: 2026-12-09
weight: 6
chapter: false
pre: " <b> 5.3.6 </b> "
draft: true
params:
  owner: "Duy"
  contributors: ["Vi","Hoài Nam"]
  report_section: "5.3.6"
---

## Objective

Serve the frontend over HTTPS through CloudFront and keep the S3 bucket private. Use the same distribution to forward REST API requests and Telegram webhooks to Regional API Gateway.

## Private S3 bucket in Sydney

In the team account, open **S3 → General purpose buckets → Create bucket**. Create `omniinbox-frontend-sydney-k7m2` in Sydney (`ap-southeast-2`). Under **Permissions**, confirm **Block all public access** is **On**. Leave S3 website hosting disabled so CloudFront can use the regular bucket endpoint with Origin Access Control (OAC).

## Steps once the REST origin is ready

1. Obtain the Regional API Gateway `REST_ORIGIN_URL` from Hoài Nam. Create a CloudFront distribution with S3 as the default behavior's origin. Use OAC to sign requests and a bucket policy scoped to the distribution. Set `index.html` as the default root object.
2. Add the REST API as the second origin. For the `/prod/*` behavior, leave the origin path empty because the URL already includes the `/prod` stage. Use HTTPS to the origin, the `CachingDisabled` cache policy, and the `AllViewerExceptHostHeader` origin request policy. Select the full method group to support `POST`, `PATCH`, and `OPTIONS`.
3. Coordinate with Vi to associate a global WAF Web ACL with CloudFront. Duy configures the origin verification header agreed by the team. Verify that the relevant Lambda functions validate the header before processing requests. Cognito and WebSocket connections use their own endpoints.
4. Hand over `PUBLIC_API_BASE_URL=https://<cloudfront-domain>/prod` to Nhật Anh, update `ALLOWED_ORIGIN` with the website origin, and upload the cloud build to S3. The frontend uses hash navigation. Preserve API error statuses and bodies by avoiding a distribution-wide rule that rewrites `403/404` to `index.html` with HTTP `200`.

## Post-deployment checks

Verify that the site loads over HTTPS and that direct public access to an S3 object is denied. Check that `/prod/*` reaches the REST origin, dynamic API responses are uncached, and API error statuses are preserved. Coordinate with Vi and Hoài Nam to test WAF and confirm that the origin guard rejects requests sent directly to the API origin even with valid application credentials. Record the E01–E05 results once the tests run.

## Evidence and conclusion

The two screenshots from 9 December 2026 show the bucket in Sydney with Block all public access enabled. CloudFront, OAC, WAF, and the E01–E05 results will be documented when the REST origin and integration inputs are ready.

![Frontend S3 bucket in Sydney](/images/5-Workshop/5-3-6/01-s3-bucket-sydney.png)

![S3 bucket with Block all public access enabled](/images/5-Workshop/5-3-6/02-s3-block-public-access.png)

## Actual issues and resolutions

No issues were recorded during the initial setup.
