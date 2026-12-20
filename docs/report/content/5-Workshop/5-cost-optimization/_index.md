---
title: "Cost Optimization"
date: 2026-12-08
weight: 5
chapter: false
pre: " <b> 5.5. </b> "
draft: false
params:
  owner: "Vi"
  contributors: ["Hoài Nam","Duy","Trung Nam"]
  report_section: "5.5"
---

## 5.5.1. Monthly cost estimate

**Region selection.** Restrictions on our AWS account at the start of the project led us to deploy regional services in **Asia Pacific (Sydney)** (ap-southeast-2). Amazon CloudFront and its associated AWS WAF web ACL have global scope.

In a future phase, we could move the backend to **Asia Pacific (Singapore)** (ap-southeast-1). Singapore is closer to Vietnam than Sydney, which could shorten the time users in Vietnam wait for conversations to load and messages to send.

[Section 6 of the proposal](../../2-proposal/) estimates a cost of **USD 8.45 per month** for two support agents handling 6,000 messages. AWS WAF and CloudFront account for **USD 7.18** (85% of the estimate), so we focused on these two services.

[AWS Pricing Calculator – Original estimate for Sydney](https://calculator.aws/#/estimate?id=2ec318ee48e87a4d9bcf951d3d545e9e7c58b79f)

## 5.5.2. Proposed cost optimization with CloudFront Free

We propose switching **OmniInbox-Manual** from **Pay-as-you-go** to **CloudFront Free** in the next phase. At the time of writing, we have checked the usage allowances and **have not switched plans**.

The [CloudFront Free plan](https://aws.amazon.com/cloudfront/pricing/) costs **USD 0 per month**. It covers content delivery, the distribution’s web ACL, supported WAF rules and request inspection. OmniInbox can continue using CloudFront and AWS WAF to protect its website and API.

### Check the Free plan allowances

1. Open [CloudFront](https://console.aws.amazon.com/cloudfront/v4/home) → **Distributions** → **OmniInbox-Manual** → **Switch to a plan**.
2. Select **Free**. Check for **Within allowance** and compare the plan’s features with the application’s requirements.

{{< workshop-screenshot plainfilename="true" src="images/5-Workshop/5-5/screenshot_1797655226.png" alt="OmniInbox-Manual shows the Free plan selected at USD 0 per month and the Within allowance status." >}}

The screenshot confirms that usage was **Within allowance** at the time of the check. Stop at the preview. Before deciding whether to switch, compare the [supported features](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/flat-rate-pricing-plan.html) with the active configuration, particularly the two WAF rules, logging and REST policies. The team stayed on pay-as-you-go pricing.

### Free plan trade-offs

| Free plan limit | Why it fits OmniInbox today | When the plan no longer fits |
|---|---|---|
| One million requests and 100 GB per month | The projected 22,000 requests and 1.12 GB per month use 2.2% and 1.12% of the respective allowances. | User growth or frequent file attachments push traffic well above the allowances on a regular basis. |
| Up to five supported WAF rules and no CAPTCHA | The web ACL uses two rules to protect against common threats and limit requests by IP address. | The application needs CAPTCHA or more than five WAF rules. |
| No CloudFront access logs or WAF request logs | Given the current scope, aggregate CloudWatch metrics are sufficient to track traffic and blocked requests. | Incident investigations or audits require individual request records. |

We accept these limits because projected traffic is low and the plan covers our current security needs. Under [AWS pricing policies](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/flat-rate-pricing-plan.html), CloudFront charges no overage fees but may adjust delivery performance if usage is unusually high or substantially exceeds the allowances for an extended period.

## 5.5.3. Projected monthly savings

Both estimates assume the Sydney Region, the same workload and the same costs for the other 10 services.

| Cost item (USD/month) | Pay as you go (current) | CloudFront Free (proposed) |
|---|---:|---:|
| AWS WAF | 7.01 | Included |
| Amazon CloudFront | 0.17 | 0.00 |
| Other 10 services | 1.27 | 1.27 |
| **Total** | **8.45** | **1.27** |

The Free plan would save **USD 7.18 per month (85%)**. Both estimates exclude taxes, AWS credits and 0.18 GB per month of direct traffic outside CloudFront.

[AWS Pricing Calculator – CloudFront Free estimate](https://calculator.aws/#/estimate?id=b619df39bfe60958c523bab4a49ce7bba362bd23)
