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

![Select Sydney when creating the frontend bucket](/images/5-Workshop/5-3-6/29-s3-create-frontend-bucket-sydney.png)

![Enable Block all public access when creating the bucket](/images/5-Workshop/5-3-6/30-s3-create-bucket-ownership-and-block-public-access.png)

## Steps once the REST origin is ready

1. Obtain the Regional API Gateway `REST_ORIGIN_URL` from Hoài Nam. Create a CloudFront distribution with S3 as the default behavior's origin. Use OAC to sign requests and a bucket policy scoped to the distribution. Set `index.html` as the default root object.

   ![Select the pay-as-you-go plan](/images/5-Workshop/5-3-6/33-cloudfront-create-select-pay-as-you-go.png)

   ![Name the CloudFront distribution](/images/5-Workshop/5-3-6/34-cloudfront-create-distribution-details.png)

   ![Select the S3 origin and grant CloudFront private bucket access](/images/5-Workshop/5-3-6/35-cloudfront-create-private-s3-origin.png)

   ![Review CloudFront settings before creation](/images/5-Workshop/5-3-6/37-cloudfront-review-before-creation.png)
2. Add the REST API as the second origin. For the `/prod/*` behavior, leave the origin path empty because the URL already includes the `/prod` stage. Use HTTPS to the origin, the `CachingDisabled` cache policy, and the `AllViewerExceptHostHeader` origin request policy. Select the full method group to support `POST`, `PATCH`, and `OPTIONS`.

   ![Select the HTTP methods for the API behavior](/images/5-Workshop/5-3-6/47-cloudfront-prod-behavior-allowed-http-methods.png)

   ![Select the cache and origin request policies for the API](/images/5-Workshop/5-3-6/48-cloudfront-prod-behavior-cache-and-origin-request-policies.png)
3. Coordinate with Vi to associate a global WAF Web ACL with CloudFront. Duy configured the custom header `x-omni-origin-verify` on the REST API origin of distribution `E39MR637G1IOL4` with the value matching `/omniinbox/prod/origin_verify_secret` (redacted in the screenshot). Verify that the relevant Lambda functions validate the header before processing requests. Cognito and WebSocket connections use their own endpoints.

   ![Configure the x-omni-origin-verify custom header on the CloudFront REST API origin with the secret value redacted](/images/5-Workshop/5-3-6/43-cloudfront-api-origin-custom-header.png)
4. Hand over `PUBLIC_API_BASE_URL=https://<cloudfront-domain>/prod` to Nhật Anh, update `ALLOWED_ORIGIN` with the website origin, and upload the cloud build to S3. The frontend uses hash navigation. Preserve API error statuses and bodies by avoiding a distribution-wide rule that rewrites `403/404` to `index.html` with HTTP `200`.

   ![S3 confirms the build upload](/images/5-Workshop/5-3-6/54-s3-frontend-upload-succeeded.png)

   ![Verify index.html and assets at the bucket root](/images/5-Workshop/5-3-6/55-s3-frontend-root-index-html-and-assets.png)

<!-- VI-WAF-BEGIN | Vi owns WAF. Duy owns S3, CloudFront and the custom header. Hoài Nam and Duy verify the origin guard. VI/EN share static/images/5-Workshop/5-3-6/. -->

## Protect the CloudFront distribution with AWS WAF {#waf}

In this section, you will create a web ACL to protect the OmniInbox web portal, REST API and Telegram webhook. A web ACL contains the rules that AWS WAF applies to requests passing through CloudFront.

Use the distribution you created earlier in section **5.3.6**. Make sure the S3 bucket contains the website files from section **5.3.5** and that `/prod/*` routes to the REST API from section **5.3.3**. The button names below match the English-language AWS console.

### 1. Identify the distribution

#### Open the OmniInbox distribution

1. Sign in to the [AWS Management Console](https://console.aws.amazon.com/) with the workshop account from section **5.2**. Enter `CloudFront` in the top search bar. Under **Services**, choose **CloudFront**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cf-open-service.png" alt="CloudFront under Services in the AWS console" >}}

2. In the left navigation pane, choose **Distributions**. In the **Name** column, find the distribution you created for OmniInbox. The example uses **OmniInbox-Manual**. If you chose a different name, use it throughout this section.

3. In the same row, check that **Status** shows **Enabled**. Record the distribution **ID**, then select the distribution name.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cf-distributions-menu.png" alt="OmniInbox-Manual listed with the status Enabled" >}}

4. In **Details**, choose the copy icon beside **Distribution domain name**. Save the domain name alongside the ID. You will use these values to identify your resource in AWS WAF and to test the website in part 6.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cf-domain.png" alt="Distribution domain name and its copy icon in the Details panel" >}}

#### Check the web portal origin

1. Below **Details**, choose the **Behaviors** tab. Find **Default (\*)** in the **Path pattern** column.

2. In the **Default (\*)** row, follow the link under **Origin or origin group** to see where CloudFront retrieves the website files.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cf-default-behavior.png" alt="The Default (*) row and the web portal origin link in Behaviors" >}}

3. CloudFront opens the **Origins** tab. In the right pane, check that **Origin type** is **S3**. Match **Origin domain** to the website bucket created earlier in section 5.3.6.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cf-s3-origin.png" alt="The default origin details show S3 as the origin type" >}}

#### Check the REST API origin

1. Use the arrow in the upper right of the details pane to collapse it. Return to **Behaviors**.

2. In the **Path pattern** column, find <code data-copy>/prod/*</code>. Check that it appears above **Default (\*)** so CloudFront routes API requests to the REST origin.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cf-api-behavior.png" alt="The /prod/* behavior has precedence 0 and appears above Default (*)" >}}

3. In the `/prod/*` row, select the linked name under **Origin or origin group**.

4. In the right pane of **Origins**, check the following fields.

   - **Origin type** shows **API Gateway**.

   - **Origin domain** matches the hostname in the REST API URL from section **5.3.3**.

   - **Origin path** is empty and appears as a dash. The request path already includes the `/prod` stage.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cf-api-origin.png" alt="The /prod/* origin shows API Gateway as the origin type and an empty origin path" >}}

If `/prod/*` is missing or either origin differs from the expected value, review the CloudFront configuration at the start of section **5.3.6** before continuing.

#### Check the AWS WAF protection status

1. Collapse the origin details pane and choose **Security**. Scroll to **Security - Web Application Firewall (WAF)**. If the panel is collapsed, use the arrow to the left of the heading to expand it.

2. Review the distribution’s protection settings. The screenshot shows **Not enabled** for **Core protections**, **Advanced DDoS protection**, **Rate limiting** and **SQL protections**. Leave these settings unchanged.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cf-security-before.png" alt="The Security tab shows Not enabled for all four protections before AWS WAF configuration" >}}

This exercise uses a distribution with no web ACL attached. If a web ACL name appears under **Enabled**, leave that association in place and select the distribution intended for this exercise.

### 2. Create the CloudFront web ACL

#### Open AWS WAF

1. Enter <code data-copy>WAF</code> in the search bar at the top of the AWS console. Under **Services**, choose **WAF & Shield**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-open-service.png" alt="WAF & Shield in the AWS console search results" >}}

2. In the left navigation pane, expand **AWS WAF** and choose **Protection packs (web ACLs)**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-waf-menu.png" alt="Protection packs (web ACLs) under AWS WAF" >}}

3. On **Resources and protection packs (web ACLs)**, choose **Create protection pack (web ACL)** at the top right of the list.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-add-pack.png" alt="Create protection pack (web ACL) above the list of web ACLs" >}}

#### Choose the application type

1. Under **Tell us about your app**, open **App category**. Select **Enterprise & business applications**, then click outside the list to close it.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-app-category.png" alt="Enterprise & business applications selected under App category" >}}

2. Under **App focus**, choose **Both API and web**. OmniInbox uses the same distribution for the web portal and REST API.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-app-traffic.png" alt="Both API and web selected under App focus" >}}

#### Select the distribution to protect

1. Scroll to **Select resources to protect** and choose **Add resources** in the upper right.

2. Under **Global**, choose **Add CloudFront or Amplify resources** to open the resource list.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-resource-type.png" alt="Add CloudFront or Amplify resources under Global in the Add resources menu" >}}

3. In **Resources**, find the distribution ID at the start of an entry in the **Name** column. Compare the hostname beside it with the **Distribution domain name** you saved in part 1.

4. Select the checkbox for the row where both values match. Check that only one distribution is selected, then choose **Add** in the lower right.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-pick-distribution.png" alt="The selected OmniInbox resource in the Resources table and the Add button at the bottom of the dialog" >}}

5. Back on the form, find the new row under **Select resources to protect**. Check that **Type** shows **CloudFront distribution**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-02-scope.png" alt="The OmniInbox resource listed as a CloudFront distribution under Select resources to protect" >}}

6. Scroll to **Choose initial protections**. Under **You build it**, select **Build your own pack from all of the protections AWS WAF offers**. Stay on this form to add the rules in parts 3 and 4.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-you-build-it.png" alt="Build your own pack from all of the protections AWS WAF offers selected under You build it" >}}

### 3. Add the AWS managed rule group

#### Select the Core rule set

1. Below **Choose initial protections**, choose **Add rules**. The **Add rules** panel opens on the right.

2. In this panel, select **AWS-managed rule group** and choose **Next** in the lower right.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-managed-type.png" alt="AWS-managed rule group selected in the Add rules panel with the Next button below" >}}

3. Under **Free**, find **Core rule set**. Choose the arrow at the end of the row to open the group settings.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-managed-list.png" alt="Core rule set at the top of the Free list with a capacity of 700" >}}

#### Review the settings and add the rule group

1. In **Details**, check that **AWS-managed rule group name** is **Core rule set**. Leave **Version** set to **Default**. The version number may differ from the screenshot.

2. Under **Inspection**, keep **All requests** selected to inspect traffic to the web portal, REST API and Telegram webhook that passes through this distribution.

3. Keep the default action for each rule in the group. Choose **Add rule** in the lower right.

   The group includes `NoUserAgent_HEADER`, which blocks requests without a `User-Agent` header. You will test this behavior in part 6.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-managed-inspection.png" alt="The Add rules panel showing Core rule set, the default version, All requests and the Add rule button" >}}

4. Back in **Add rules**, check for **Saved** below `AWS-AWSManagedRulesCommonRuleSet`. The row shows **700 WCU**. AWS WAF uses web ACL capacity units (WCU) to measure the capacity required by rules.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-managed-saved.png" alt="AWS-AWSManagedRulesCommonRuleSet showing Saved and 700 WCU" >}}

### 4. Limit requests per source IP

For this exercise, set a limit of 1,000 requests per source IP address over five minutes. When the rate exceeds the limit, AWS WAF starts blocking additional requests from that IP address.

#### Choose a rule type

1. In the **Add rules** panel, choose **Add rule** below `AWS-AWSManagedRulesCommonRuleSet`.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-rate-add.png" alt="Add rule below AWS-AWSManagedRulesCommonRuleSet" >}}

2. Select **Custom rule** and choose **Next**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-custom-type.png" alt="Custom rule and Next in the Add rules panel" >}}

3. Scroll down, select **Rate-based rule** and choose **Next**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-rate-type.png" alt="Rate-based rule selected above the Next button" >}}

#### Set the limit for each IP address

1. Stay in **Visual** mode. Under **Action**, choose **Block**.

2. In **Rule name**, enter `omniinbox-rate-limit-ip`.

3. Under **Statement**, click **Rate limit**, press **Ctrl + A** and enter <code data-copy>1000</code>.

4. For **Evaluation window**, choose **5 minutes**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-04-rate-limit.png" alt="The omniinbox-rate-limit-ip rule with Block selected and a limit of 1000 requests in 5 minutes" >}}

5. Scroll down to **Rule configuration**. Under **Request aggregation**, choose **Source IP address** so AWS WAF counts requests separately for each source IP address.

6. Under **Scope of inspection and rate limiting**, choose **Consider all requests**. The count includes requests for website files and requests to `/prod/*`.

7. Choose **Add rule** in the lower right.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-rate-source-ip.png" alt="Source IP address and Consider all requests selected above the Add rule button" >}}

#### Set the rule order

1. In **Add rules**, check that `omniinbox-rate-limit-ip` shows **Saved** and **2 WCU**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-rate-saved.png" alt="The saved omniinbox-rate-limit-ip rule below the AWS rule group and the Edit rule order button" >}}

2. Choose **Edit rule order** below the list.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-rule-order-edit.png" alt="Edit rule order below the two rules in the Add rules panel" >}}

3. Click and hold the six dots to the left of `omniinbox-rate-limit-ip`. Drag the row above `AWS-AWSManagedRulesCommonRuleSet` and release it.

4. Choose **Save rule order** in the lower right of the **Add rules** panel.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-rule-order-save.png" alt="The omniinbox-rate-limit-ip rule in the first row and the Save rule order button" >}}

5. When **Successfully updated the rule priority** appears, check that `omniinbox-rate-limit-ip` is the first entry.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-rule-order-updated.png" alt="Successfully updated the rule priority message after saving the new order" >}}

   AWS WAF evaluates rules from top to bottom. With this order, it counts requests by IP before evaluating **Core rule set**.

6. Choose the arrow in the upper right of **Add rules** to return to the web ACL form.

### 5. Save and confirm the association

#### Name and save the web ACL

1. Under **Select resources to protect**, compare the distribution ID with the one you recorded in part 1.

2. Scroll down to **Name and describe**. In **Name**, enter `omniinbox-prod-web-acl`.

   AWS WAF uses this name to identify the web ACL and its CloudWatch metrics. Check the spelling before saving because you cannot rename the web ACL later.

3. In **Description - optional**, enter `Protect the OmniInbox web portal, REST API and Telegram webhook on CloudFront.`

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-acl-name.png" alt="Name and description for omniinbox-prod-web-acl under Name and describe" >}}

4. Choose the arrow next to **Customize protection pack (web ACL) - optional** to expand **Logging destination**.

5. Leave **Logging destination type** set to **Amazon CloudWatch Logs**. Leave **Amazon CloudWatch Logs log group** empty.

   In part 6, you will check the number of blocked requests using the `BlockedRequests` metric in CloudWatch. You can view this metric without creating a log group for individual requests.

6. Choose **Create protection pack (web ACL)** in the lower right.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-acl-save.png" alt="Empty Amazon CloudWatch Logs log group field and the Create protection pack (web ACL) button" >}}

#### Review the new web ACL

1. When AWS WAF returns to **Resources and protection packs (web ACLs)**, look for the successful association message. Compare the distribution ID and domain name with the values you saved in part 1.

2. In **Protection packs (web ACLs)**, select the row for `omniinbox-prod-web-acl`. Check that the **Rules** column shows **2 rules**.

3. In the right panel, choose the copy icon beside **ARN** and save the value for section **5.4.2**. Choose **Manage rules** to review the two entries.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-acl-open-saved.png" alt="Successful CloudFront association, 2 rules in the Rules column and the Manage rules button on the right" >}}

4. In **Manage rules for omniinbox-prod-web-acl**, scroll to the rule list below **Introducing new rule management**.

5. Verify that the two entries appear in the order you saved in part 4.

   - The first row shows `omniinbox-rate-limit-ip` with **2 WCU**.

   - The second row shows `AWS-AWSManagedRulesCommonRuleSet` with **700 WCU**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-05-rule-order.png" alt="Manage rules lists the IP rate limit before the Core rule set" >}}

#### Disable request sampling

Requests to the API and Telegram webhook can contain tokens in the `Authorization` and `X-Telegram-Bot-Api-Secret-Token` headers. In this exercise, turn off request sampling before sending authenticated requests.

1. In **Manage rules**, choose the left arrow next to `omniinbox-prod-web-acl` to return to the web ACL details.

2. Scroll to the bottom of the right panel and choose **Configure logging and sampled requests**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-sampling-open.png" alt="Configure logging and sampled requests in the omniinbox-prod-web-acl details panel" >}}

3. On **Configure logging**, check the status of **Sampled requests** in the **Logging** panel. The screenshot shows sampling enabled even though **Logging destination** is **Disabled**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-sampling-overview.png" alt="Logging destination and Sampled requests before the change" >}}

4. Scroll past **Data protection settings** to **Sampled requests**. Check the sampling status for the default action. If it already shows **Disabled**, go to step 9 to check both rules.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-sampling-enabled.png" alt="Sampling enabled for the default action of the web ACL" >}}

5. Choose **Edit** in the upper right of **Sampled requests**. Leave **CloudWatch metrics** unchanged for the test in part 6.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-sampling-edit.png" alt="The Edit button in Sampled requests above Cross-Region analytics" >}}

6. In the right panel, under **Status**, select **Disable sampled requests**. This turns off sampling for both rules and the default action of the web ACL.

7. Choose **Save** in the lower right.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-sampling-disable.png" alt="Disable sampled requests selected above the Save button" >}}

8. After AWS WAF confirms the update, check that the left column of **Sampled requests** shows **Disabled**.

9. Under **Rules with no sample requests**, check for both `omniinbox-rate-limit-ip` and `AWS-AWSManagedRulesCommonRuleSet`. If either entry is missing, follow steps 5 through 8 to disable sampling for all rules.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-sampling-disabled.png" alt="Request sampling disabled for the default action and both web ACL rules" >}}

#### Verify the web ACL in CloudFront

1. Enter `CloudFront` in the search bar at the top of the AWS console. Under **Services**, choose **CloudFront**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cf-return.png" alt="CloudFront in the AWS console search results under Services" >}}

2. In the left navigation pane, choose **Distributions**.

3. Find the distribution with the **ID** you saved in part 1. Check that **Status** shows **Enabled** in the same row.

4. Select the distribution name in the **Name** column. The example shows **OmniInbox-Manual**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cf-check-distribution.png" alt="OmniInbox-Manual with the status Enabled in the Distributions list" >}}

5. Below **Details**, choose the **Security** tab.

6. Under **Security - Web Application Firewall (WAF)**, check for **Enabled**. Compare the web ACL name below the status with the name you entered in **Name and describe**. The example shows **omniinbox-prod-web-acl (WAFv2)**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-06-association.png" alt="The Security tab for OmniInbox-Manual shows Enabled and the associated omniinbox-prod-web-acl (WAFv2) web ACL" >}}

### 6. Compare an allowed request and a blocked request (E03)

Send two requests for `index.html` on the same distribution. The first includes the `User-Agent` header. The second omits it to test `NoUserAgent_HEADER` in **Core rule set**.

#### Open the OmniInbox home page through CloudFront

1. In the distribution’s **Details** panel, copy **Distribution domain name**. Paste the domain into your browser’s address bar and press **Enter**.

2. Check that the OmniInbox home page opens. In the screenshot, **Đăng nhập Portal** appears in the upper right. You can run this test without signing in.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-portal-check.png" alt="The OmniInbox home page with the Đăng nhập Portal button on the CloudFront domain" >}}

#### Send two requests for the same file on CloudFront

1. Press **Windows + S** and enter `PowerShell` in the search box.

2. Under **Best match**, choose **Windows PowerShell**. Wait for the command prompt to appear.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-powershell-open.png" alt="Windows PowerShell under Best match in Windows Search" >}}

3. Choose the copy icon on the code block below. In PowerShell, press **Ctrl + V** to paste the entire block, then press **Enter**.

   ```powershell
   & {
       $domain = (Read-Host "CloudFront domain (dxxxx.cloudfront.net)").Trim()
       if ($domain -notmatch '^[a-z0-9-]+\.cloudfront\.net$') {
           throw "Enter only the distribution domain, without https:// or a path."
       }
       $url = "https://$domain/index.html"
       Get-Date -Format o
       Write-Output "Normal"
       curl.exe -sS -D - -o NUL "$url" |
           Where-Object { $_ -match '^(HTTP/|x-amz-cf-id:)' }
       Write-Output "No User-Agent"
       curl.exe -sS -D - -o NUL -H "User-Agent:" "$url" |
           Where-Object { $_ -match '^(HTTP/|x-amz-cf-id:)' }
   }
   ```

4. Wait for the **CloudFront domain (dxxxx.cloudfront.net)** prompt.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-powershell-domain.png" alt="PowerShell waiting for the CloudFront domain after running the script" >}}

5. Copy the hostname you saved in part 1. Use only the portion ending in `.cloudfront.net`, without `https://` or a path. Paste it at the prompt and press **Enter**.

#### Check the PowerShell results

1. Find **Normal** and check for **200 OK** on the next line. This indicates that CloudFront returned `index.html`.

2. Find **No User-Agent** and check for **403 Forbidden** on the next line. This is the expected response when AWS WAF blocks the request without the `User-Agent` header.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-07-e03-http.png" alt="PowerShell showing 200 OK for Normal and 403 Forbidden for No User-Agent" >}}

3. Record the date, time and UTC offset directly above **Normal**. Keep the PowerShell output for comparison with the CloudWatch graph.

If your results differ from the screenshot, check the following settings before running the commands again.

- **Both requests return 403.** Check that `index.html` is at the root of the S3 bucket. Review the CloudFront read permission in the bucket policy and the Origin Access Control (OAC) settings at the start of section **5.3.6**.

- **Both requests return 200.** Compare the hostname with **Distribution domain name**. Verify the association on the **Security** tab and check that `NoUserAgent_HEADER` in **Core rule set** uses **Block**. If you just saved the settings, wait a few minutes and try again.

#### Find the AWS WAF metrics in CloudWatch

1. Return to the AWS console. Enter `CloudWatch` in the search box at the top and choose **CloudWatch** under **Services**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cw-open-service.png" alt="CloudWatch in the Services group" >}}

2. In the upper right, select **United States (N. Virginia)** (`us-east-1`) to view the AWS WAF metrics for CloudFront. The S3 bucket and REST API remain in **Asia Pacific (Sydney)**.

3. In the left navigation pane, expand **Metrics**. Choose **Classic metrics** directly below **Query Studio**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cw-classic-metrics.png" alt="CloudWatch in United States (N. Virginia) with Classic metrics under Metrics" >}}

4. On the **Browse** tab, choose **WAFV2**, then **Rule, WebACL**. Check that the Region below the breadcrumb is **N. Virginia**.

5. Enter `BlockedRequests` in the search box above the table. Select **Metric name = BlockedRequests** from the suggestions.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cw-search.png" alt="Metric name = BlockedRequests under WAFV2, Rule, WebACL" >}}

6. Find your web ACL in the **WebACL** column. Select the two **BlockedRequests** rows with **ALL** and **AWS-AWSManagedRulesCommonRuleSet** in the **Rule** column.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cw-metric-row.png" alt="Two BlockedRequests rows selected for OmniInbox and Graphed metrics showing a count of 2" >}}

   **ALL** counts requests blocked across the web ACL. **AWS-AWSManagedRulesCommonRuleSet** counts requests blocked by **Core rule set**. One request can appear in both counts, so do not add the values together.

If either row is missing, check that the Region is **N. Virginia** and that PowerShell returned **403 Forbidden**. Wait a few minutes, then choose the refresh button in the upper right of the graph.

#### Check the time of the block in Amazon CloudWatch

1. Choose **Graphed metrics (2)** to the right of **Multi source query**. In **Statistic**, choose <code data-copy>Sum</code> for both rows.

2. In **Period**, choose **1 minute** for both rows to see the number of blocks per minute.

3. Above the graph, select a time range that includes your test. Check the time zone beside **Custom**. If it shows **UTC timezone**, convert your PowerShell timestamp to UTC before comparing the results.

   For example, the PowerShell screenshot shows a `+07:00` offset. Subtract seven hours from `13:55:54` to get `06:55:54 UTC` on the same day.

4. On the **BlockedRequests** graph, hover over the point closest to your test time. Read the number of requests blocked by **Core rule set** during that minute. The example shows **1** block around **06:55 UTC**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-6/waf-cw-period.png" alt="BlockedRequests at 1 around 06:55 UTC with Sum and 1 minute selected for both rows" >}}

5. Save the PowerShell output and CloudWatch graph screenshots for section **5.4.2**. Check all three results for **E03**.

   - The normal request returns **200 OK**.

   - The request without `User-Agent` returns **403 Forbidden**.

   - The `BlockedRequests` metric for **Core rule set** records a block during the same time window.

   The graph identifies the rule group. If several people share the application, run the test during a quiet period so you can compare the results more easily.

#### Prepare for the security checks in section 5.4.2

Save the distribution ID and domain name together with the web ACL ARN. Record the rule order, WCU values and IP rate limit. Before sharing screenshots, hide AWS account IDs, IP addresses and session details.

The web ACL inspects requests that pass through CloudFront. To prepare for **E04**, check that the REST origin has the `X-Omni-Origin-Verify` header and that the Lambda functions handling REST requests can read `/omniinbox/prod/origin_verify_secret` as described in section **5.3.1**. Keep the parameter value out of screenshots, frontend code and shell history.

In section **5.4.2**, you will check S3 access through OAC (E01), routing to the REST API (E02), rejection of direct API Gateway requests without the verification header (E04) and API caching (E05).

See [web ACL creation](https://docs.aws.amazon.com/waf/latest/developerguide/web-acl-creating.html), [Core rule set](https://docs.aws.amazon.com/waf/latest/developerguide/aws-managed-rule-groups-baseline.html) and [rate-based rule settings](https://docs.aws.amazon.com/waf/latest/developerguide/waf-rule-statement-type-rate-based-high-level-settings.html).

<!-- VI-WAF-END -->

## Post-deployment checks

Verify that the site loads over HTTPS and that direct public access to an S3 object is denied. Check that `/prod/*` reaches the REST origin, dynamic API responses are uncached, and API error statuses are preserved. Coordinate with Vi and Hoài Nam to test WAF and confirm that the origin guard rejects requests sent directly to the API origin even with valid application credentials. Record the E01–E05 results once the tests run.

### HN-19 Frontend Release (PR #11 · `976d013`) & CloudFront Invalidation

On 17–18 December 2026, Duy cut over the frontend from PR #7 (`6a1d087`) to **PR #11 (`976d013`)** via AWS CloudShell (`ap-southeast-2`) following the release checklist:
1. Verified bucket `omniinbox-frontend-sydney-k7m2` had all four Block Public Access flags enabled and distribution `E39MR637G1IOL4` (`dm57eupshw0mv.cloudfront.net`) was `Deployed`.
2. Backed up all 21 existing S3 objects and metadata prior to cutover, confirming that the shared file `assets/vendor-motion-CjMwq0pQ.js` was missing `CacheControl` at S3 origin.
3. Kept existing assets intact (no `--delete`), uploaded the 11 new assets first while setting `Cache-Control: public,max-age=31536000,immutable` on `assets/vendor-motion-CjMwq0pQ.js`, verified all 12/12 assets on S3, and uploaded `index.html` last (`text/html; charset=utf-8`, `no-cache,max-age=0,must-revalidate`).
4. Created a targeted CloudFront invalidation for `/`, `/index.html`, and `/assets/vendor-motion-CjMwq0pQ.js` (ID `I37C1PJ008BLGDXHBQKIZCW50H`, status `Completed`).
5. Verified `verify.py candidate --live` passed **28/28 requests** (14 URLs × `identity` & `gzip`, zero `CACHE_MISMATCH`) across both `SYD3-P3` and `SGN50-P4`, and confirmed in browser DevTools Network that PR #11 bundles (`index-BDdyFcwU.js`, `InboxView-CVMG2Jyh.js`, `vendor-motion-CjMwq0pQ.js`, `index-Bc_aoMG0.css`) loaded `200 OK` with no 403/404 chunk errors.

![Pre-deploy verification of private S3 bucket and CloudFront distribution (Account ID and ARN redacted)](/images/5-Workshop/5-3-6/65-hn19-predeploy-s3-cloudfront-check.png)

![Backup of 21 existing S3 objects and metadata snapshot before PR #11 cutover](/images/5-Workshop/5-3-6/66-hn19-s3-backup-and-metadata-before.png)

![Final index.html upload and completed CloudFront invalidation for the three paths](/images/5-Workshop/5-3-6/67-hn19-index-upload-and-cf-invalidation.png)

![Live candidate verification passing 28/28 requests at POP SYD3-P3](/images/5-Workshop/5-3-6/68-hn19-verify-candidate-live-syd3.png)

![Browser DevTools Network confirming PR #11 assets load cleanly over CloudFront HTTPS](/images/5-Workshop/5-3-6/69-hn19-browser-network-pr11-assets.png)

## Evidence and conclusion

The screenshots confirm the Sydney bucket with Block all public access enabled, the `x-omni-origin-verify` custom header configured on the REST API origin, the frontend build uploaded to S3, and the sign-in form loading over CloudFront HTTPS. All edge verification checks **E01–E05** (S3/OAC, `/prod/*` routing, WAF Block, direct API origin rejection with valid credentials but missing verification header, and uncached API responses) passed and are documented in section 5.4.2.

![Frontend S3 bucket in Sydney](/images/5-Workshop/5-3-6/01-s3-bucket-sydney.png)

![S3 bucket with Block all public access enabled](/images/5-Workshop/5-3-6/02-s3-block-public-access.png)

![The landing page loads over CloudFront HTTPS](/images/5-Workshop/5-3-6/56-frontend-cloudfront-index-html-https.png)

![The sign-in form loads when opening /#login directly over CloudFront HTTPS](/images/5-Workshop/5-3-6/57-frontend-cloudfront-login-form-https.png)

## Actual issues and resolutions

AWS initially required account verification to create the CloudFront distribution. The distribution was created after contacting AWS Support. After the frontend upload, opening /#login directly returned AccessDenied. After addressing the default page configuration, /#login loaded the sign-in form.
