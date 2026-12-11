---
title: "Workshop"
date: 2026-12-08
weight: 5
chapter: false
pre: " <b> 5. </b> "
draft: false
params:
  owner: "Trung Nam"
  contributors: ["Vi","Hoài Nam","Duy","Nhật Anh"]
  report_section: "5"
---

# OmniInbox — Serverless Omnichannel Customer Support Inbox on AWS

#### Overview

Small and medium online stores often receive customer messages scattered across multiple platforms. With a small team, switching between apps leads to missed inquiries, slow responses, and duplicate replies to the same customer. Managers also lack a clear way to track conversation status and agent ownership.

**OmniInbox** addresses this with a unified inbox built on **AWS Serverless**, enabling agents to read, assign, and reply in real time from a single web interface. This workshop integrates **Telegram** as a live channel alongside three simulated channels (**Shopee, Zalo, WebChat**) to demonstrate omnichannel handling. Throughout this section, you will manually deploy, test, measure and optimize costs, clean up resources, and recreate the stack with **AWS CDK**.

The workshop deploys regional resources in **Asia Pacific (Sydney)** (ap-southeast-2).

#### Contents

1. [Introduction](1-introduction/)
2. [Prerequisites](2-prerequisites/)
3. [Manual Deployment](3-manual-deployment/)
4. [Testing & Demo](4-testing-demo/)
5. [Cost Optimization](5-cost-optimization/)
6. [Clean Up](6-manual-cleanup/)
7. [AWS CDK](7-cdk-recreation/)
