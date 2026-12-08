---
title: "Introduction"
date: 2026-12-08
weight: 1
chapter: false
pre: " <b> 5.1. </b> "
draft: true
params:
  owner: "Vi"
  contributors: ["Hoài Nam","Duy","Nhật Anh"]
  report_section: "5.1"
---

<!-- REPORT SCAFFOLD — execution has not been recorded.
Owner: Vi. Contributors: Hoài Nam, Duy, Nhật Anh.
Keep the VI version aligned; replace TODO with actual content and evidence.
Images: static/images/5-Workshop/5-1/ (relative to docs/report).
-->

## Problem & Goals

TODO: State the omnichannel support problem for small online stores (~2 agents, 6,000 messages/month), scope (real Telegram + simulated Shopee/Zalo/WebChat), and optional AI reply suggestion.

## System Architecture

TODO: Embed the approved architecture diagram and summarize AWS service roles (`ap-southeast-1` backend; Global/`us-east-1` CloudFront + WAF; direct Cognito and WebSocket connections; optional Bedrock).

## Data Flow

TODO: Summarize the inbound flow (Telegram/simulator → CloudFront/WAF → ingest → SQS/DLQ → normalizer → DynamoDB → WebSocket) and the outbound reply flow.
