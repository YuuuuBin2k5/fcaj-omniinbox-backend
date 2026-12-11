---
title: "Cognito, SSM & IAM"
date: 2026-12-08
weight: 1
chapter: false
pre: " <b> 5.3.1 </b> "
draft: false
params:
  owner: "Vi"
  contributors: []
  report_section: "5.3.1"
  screenshot_revision: 2
---

In this lab, you will create two staff accounts for OmniInbox, store three secrets in Parameter Store, and grant each Lambda function the permissions it needs. The workshop environment uses a fixed AWS Region, **Asia Pacific (Sydney)** (ap-southeast-2).

## 1. Create staff accounts in Amazon Cognito

<!-- Workshop screenshots: capture the screen for each step and highlight the control named in alt. Save each PNG at its src path under static/. Both language versions share the same images. When adding screenshots, redact the account ID in ARNs and keep passwords, parameter values, and the bot token out of the frame. -->

### Open Amazon Cognito

Open the [AWS Management Console](https://console.aws.amazon.com/) and sign in with the workshop account from section 5.2. The button names below match the English-language console.

1. Enter `Cognito` in the top search bar. Under **Services**, choose **Cognito** to open the service.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-open-service.png" alt="Cognito search result outlined in red under Services in the AWS console" >}}

2. In the left navigation pane of Cognito, choose **User pools**. If the pane is collapsed, open the menu in the upper left.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-user-pools.png" alt="User pools outlined in red in the left navigation pane of Amazon Cognito" >}}

3. On the **User pools** page, choose **Create user pool** on the right of the list.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-create-user-pool.png" alt="Create user pool button outlined in red on the right of the User pools list" >}}

### Create a user pool for the web application

1. On **Set up resources for your application**, scroll past **How it works** to the **Define your application** panel.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-define-application.png" alt="Define your application panel directly below How it works" >}}

2. Under **Application type**, choose **Single-page application (SPA)** for the OmniInbox web portal.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-application-type.png" alt="Single-page application (SPA) selected under Application type" >}}

3. In **Name your application**, replace the default name with `omniinbox-web-client`. This is the app client for the web portal.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-app-name.png" alt="Name your application field showing omniinbox-web-client" >}}

4. Scroll to **Configure options**. Under **Options for sign-in identifiers**, select only **Email** so staff can sign in with their email addresses.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-sign-in-email.png" alt="Email selected under Options for sign-in identifiers" >}}

5. Under **Self-registration**, clear **Enable self-registration**. An administrator will create the staff accounts later.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-self-registration.png" alt="Enable self-registration checkbox cleared" >}}

6. At the bottom of the form, finish configuring the user directory.

   - **Required attributes for sign-up**: Keep the default.
   - **Return URL**: Leave empty.
   - Choose **Create user directory** in the lower right to create the user pool and app client.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-create-user-directory.png" alt="Create user directory button below the Return URL field" >}}

7. When the green banner confirms that omniinbox-web-client and the user pool were created, scroll to the bottom of the setup page. Choose **Go to overview**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-go-to-overview.png" alt="Success banner at the top and Go to overview in the lower right" >}}

8. On **Overview**, the pool still has the name Cognito assigned. Choose **Rename** in the upper right to open the name editor.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-rename-button.png" alt="Rename button to the right of the user pool overview heading" >}}

9. In the **Edit** dialog, rename the user pool.

   - **User pool name**: Replace the current name with `omniinbox-agent-pool`.
   - Choose **Save changes**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-pool-name.png" alt="User pool name set to omniinbox-agent-pool with Save changes below" >}}

10. When the green banner confirms the rename, find **User pool ID** under **User pool information**. Choose the copy icon to the left of the ID and save it for the API Gateway configuration in section 5.3.3 and the frontend in section 5.3.5.

    {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-copy-pool-id.png" alt="Copy icon beside the User pool ID for omniinbox-agent-pool" >}}

### Check sign-up settings and the Lite plan

1. On the **Overview** page for omniinbox-agent-pool, find **Authentication** in the left pane and choose **Sign-up**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-signup-menu.png" alt="Sign-up under Authentication in the user pool navigation pane" >}}

2. Scroll down to **Self-service sign-up**. If **Self-registration** shows **Disabled**, as in the screenshot, self-registration is already off. Go to step 5 to check the pool’s feature plan.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-signup-settings.png" alt="Self-registration showing Disabled" >}}

3. If the status is **Enabled**, choose **Edit** in the upper right of the **Self-service sign-up** panel.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-edit-self-service-signup.png" alt="Edit button to the right of Self-service sign-up" >}}

4. On **Edit self-service sign-up**, turn off self-registration.

   - **Enable self-registration**: Clear the checkbox.
   - Choose **Save changes**.
   - Back on **Sign-up**, check that the status is **Disabled**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-save-self-registration.png" alt="Enable self-registration cleared and Save changes highlighted" >}}

5. Scroll down in the **left navigation pane** to **Settings**. Choose **Feature plan**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-feature-plan-menu.png" alt="Feature plan under Settings in the left navigation pane" >}}

6. In **Plan details**, find the blue **Current plan** banner. The screenshot shows it above **Essentials**. If it is already above **Lite**, go to step 12 to check MFA.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-essentials-current-plan.png" alt="Current plan banner at the top of the Essentials column" >}}

7. To switch from Essentials to Lite, choose **Other plans** in the **Plan details** column, just below **AWS pricing calculator**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-other-plans.png" alt="Other plans link on the left of the plan comparison table" >}}

8. In the pop-up beside **Other plans**, choose **Compare with Lite**. A **Lite** column appears in the table.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-compare-lite.png" alt="Compare with Lite link in the Other plans pop-up" >}}

9. In the **Lite** column, choose **Switch to Lite**. Cognito opens a page where you can review the requirements before confirming.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-switch-to-lite.png" alt="Switch to Lite link in the Lite column to the left of Essentials" >}}

10. If **Confirm** is disabled and Cognito asks you to switch to **Classic UI** as shown below, follow these steps. If **Confirm** is already available, go to step 11.

    {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-lite-requires-classic-ui.png" alt="Classic UI link and refresh button in the requirements panel, with Confirm disabled" >}}

    1. Choose **Classic UI** in the requirements panel and keep the **Switch to Lite** tab open.
    2. Under **Branding → Domain** for this pool, edit the existing domain. Set **Branding version** to **Hosted UI (classic)** and save the change.
    3. Return to **Switch to Lite**. Choose the **↻** refresh button in the upper right of the requirements panel to recheck the domain.

11. On **Switch to Lite**, review the details before confirming.

    - **User Pool**: Check that the name is omniinbox-agent-pool.
    - Review the yellow warning. Switching to Lite removes access to the pool’s recovery history and the ability to restore it to an earlier point in time.
    - If you accept that for this workshop pool, choose **Confirm** in the lower right.
    - Open **Settings → Feature plan** and check that the **Current plan** banner is above **Lite**.

    {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-confirm-lite.png" alt="Confirm enabled below the point-in-time recovery warning" >}}

12. In the pool’s left navigation pane, return to **Authentication** and choose **Sign-in** to check the sign-in settings.

    {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-signin-menu.png" alt="Sign-in under Authentication in the navigation pane" >}}

13. On **Sign-in**, scroll down to **Multi-factor authentication** and check **MFA enforcement**. The pool shown here uses **No MFA**. **Optional** also works for the workshop’s demo accounts. Keep the default password policy.

    {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-mfa.png" alt="MFA enforcement showing No MFA in the Multi-factor authentication panel" >}}

### Check the app client

1. On the **Sign-in** page for omniinbox-agent-pool, find **Applications** in the left navigation pane and choose **App clients**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-app-clients-menu.png" alt="App clients under Applications in the left navigation pane" >}}

2. In the **App clients** table, choose the omniinbox-web-client link in the **App client name** column.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-open-app-client.png" alt="The omniinbox-web-client link in the App clients table" >}}

3. Under **App client information**, check the following fields.

   - **Client secret**: Check that the field shows a dash. This means the app client has no client secret.
   - **Client ID**: In the row just above, choose the copy icon to the left of the value and save your ID for section 5.3.5.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-client-id-and-secret.png" alt="A dash under Client secret and a copy icon beside the Client ID" >}}

4. Choose **Edit** in the upper-right corner of **App client information**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-edit-auth-flows.png" alt="Edit button in the upper-right corner of App client information" >}}

5. On the **Edit app client information** page, find **Authentication flows**. Make sure both options outlined in red in the screenshot are selected.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-auth-flows-before-edit.png" alt="Red outlines mark the SRP sign-in and session refresh options." >}}

   - **Sign in with secure remote password (SRP)** (ALLOW_USER_SRP_AUTH) lets staff sign in to OmniInbox with their email and password.
   - **Get new user tokens from existing authenticated sessions** (ALLOW_REFRESH_TOKEN_AUTH) lets OmniInbox obtain fresh tokens so staff can keep working without signing in again.

6. If you selected a checkbox in step 5, scroll to the bottom of the page and choose **Save changes** in the lower-right corner. If both boxes were already selected, continue to the next section to create the staff accounts.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-save-client.png" alt="Save changes button in the lower-right corner of the app client form" >}}

### Create two demo accounts in Amazon Cognito

#### Create the accounts for Minh and Lan

1. In the left navigation pane for omniinbox-agent-pool, find **User management** and choose **Users**. If the group is collapsed, choose the arrow beside its name to reveal **Users**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-users-menu.png" alt="Overview of omniinbox-agent-pool with Users highlighted under User management" >}}

2. On the **Users** page, choose **Create user** in the upper-right corner of the table to open the form for Minh’s account.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-users-create-button.png" alt="Create user button in the upper-right corner of the empty Users table" >}}

3. In the **User information** panel, under **Invitation message**, select **Don't send an invitation**. The two .local addresses in this section are OmniInbox sign-in names and have no mailbox to receive an invitation.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-user-no-invitation.png" alt="Don't send an invitation selected under Invitation message" >}}

4. In **Email address**, enter `agent.minh@omniinbox.local`.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-user-email-minh.png" alt="The Email address field containing agent.minh@omniinbox.local" >}}

5. Just below Minh’s address, check the following settings.

   - **Mark email address as verified**: Select the checkbox.
   - **Phone number**: Leave empty.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-user-email-verified.png" alt="Blue check mark beside Mark email address as verified below Minh’s address" >}}

6. Scroll down to **Temporary password** to set Minh’s temporary password.

   - Select **Set a password**.
   - **Password**: Enter Minh’s temporary password and keep it for his first sign-in.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-user-set-temp-password.png" alt="In the Temporary password section, Set a password is selected and the Password field is filled in." >}}

7. Choose **Create user** in the lower-right corner of the form to create Minh’s account.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-user-submit.png" alt="Create user highlighted at the bottom of Minh’s form" >}}

8. Return to **Users**, choose **Create user**, and repeat steps 3–7 for Lan.

   - **Email address**: Enter `agent.lan@omniinbox.local`.
   - **Password**: Set a separate temporary password for Lan.

   Once you have created both accounts, find Minh and Lan in the **Email address** column. Check these values in both rows.

   - **Email verified**: **Yes**.
   - **Confirmation status**: **Force change password**.
   - **Status**: **Enabled**.

   Both users are ready to change their temporary passwords at first sign-in.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-users-force-change-password.png" alt="Minh and Lan in the Users table with Yes, Force change password, and Enabled on both rows" >}}

#### Change each password at first sign-in and check both accounts

Change each account’s temporary password on the Cognito sign-in page, then return to the AWS console to check both users. The screenshots show Lan’s first sign-in.

1. In the user pool’s left navigation pane, under **Applications**, choose **App clients**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-users-to-app-clients.png" alt="Overview of omniinbox-agent-pool with App clients highlighted under Applications" >}}

2. In the **App clients** table, choose omniinbox-web-client in the **App client name** column.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-open-app-client.png" alt="The omniinbox-web-client link in the App clients table" >}}

3. On the **App client: omniinbox-web-client** page, look in the upper-right corner. Choose **View login page**, immediately to the right of **Delete**. A new tab opens. Keep the AWS console tab open.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-demo-view-login-page.png" alt="View login page highlighted to the right of Delete on the omniinbox-web-client page" >}}

   - **If you see the Email field**, continue to step 4 to change Lan’s and Minh’s passwords.
   - **If the tab shows an error before the Email field appears**, skip steps 4–8 and go straight to [section 2 – Store the secrets in Parameter Store](#2-store-the-secrets-in-parameter-store). You can change the passwords later, once the OmniInbox frontend connects to Cognito in section 5.3.5.

     At that point, open the OmniInbox sign-in page labeled **Xác thực qua Amazon Cognito** (sign in with Amazon Cognito). For each account still in **Force change password**, sign in with its temporary password, enter a new password, and choose **Đổi mật khẩu** (change password). In **Cognito → Users**, verify that both Lan and Minh show **Confirmed** under **Confirmation status** and **Enabled** under **Status**.

4. On the **Sign in with your email and password** page, copy the URL from the browser’s address bar for the second account. Then sign in as Lan.

   - **Email**: Enter `agent.lan@omniinbox.local`.
   - **Password**: Enter Lan’s temporary password.
   - Choose **Sign in**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-demo-sign-in-lan.png" alt="Sign-in form with Lan’s email, her masked temporary password, and the Sign in button" >}}

5. On the **Change Password** page, change Lan’s password.

   - **New Password**: Enter Lan’s new password.
   - **Enter New Password Again**: Enter the same password again.
   - When all the requirements below have green check marks, choose **Send**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-demo-change-password.png" alt="Change Password form with both passwords masked, green check marks, and the Send button" >}}

6. Look for **Successfully signed in** on the next page. You left the **Return URL** empty when creating the app client, so Cognito shows its default success page here.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-demo-sign-in-success.png" alt="Default Cognito redirect page showing Successfully signed in" >}}

   Reopen the sign-in page and repeat steps 4–6 for `agent.minh@omniinbox.local` using Minh’s temporary password. If the browser signs you back in as Lan, open a private window (**Ctrl+Shift+N** in Chrome or Edge) and paste the URL you copied in step 4. If Minh has already changed his password, continue to step 7.

7. Return to the **AWS console** tab. In the left navigation pane, under **User management**, choose **Users**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/cognito-demo-return-to-users.png" alt="Users highlighted under User management on the app client page" >}}

8. In the **Users** table, find Minh and Lan in the **Email address** column. Check the following columns in both rows.

   - **Confirmation status**: **Confirmed**.
   - **Status**: **Enabled**.

   If an old status is still displayed, choose the refresh button (the circular arrow) above the table.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/03-cognito-users-confirmed.png" alt="The rows for Minh and Lan both show Confirmed under Confirmation status and Enabled under Status" >}}

## 2. Store the secrets in Parameter Store

OmniInbox uses a webhook secret to verify requests from Telegram, an origin secret to verify requests from CloudFront, and a bot token to send replies. Create a separate parameter for each secret.

### Generate two secrets on your computer

Keep the **AWS console** tab open in your browser. You will use OpenSSL to generate two random strings on your computer: one for the **webhook secret** and another for the **origin secret**. You will store them in **Parameter Store** in the next section. On macOS or Linux, open a terminal with OpenSSL installed and start at step 2.

1. On Windows, press **Windows + S** to open Search and type `Git Bash`. Under **Best match**, select the **Git Bash** app outlined in red in the screenshot. Wait for the terminal window to open and display the $ prompt.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/windows-search-git-bash.png" alt="The Git Bash app outlined in red under Best match in Windows Search" >}}

2. At the $ prompt, type the following command. Enter only the command, without the $ character. The screenshot shows the command before pressing **Enter**.

   ```bash
   openssl rand -hex 24
   ```

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/ssm-generate-secret-command.png" alt="The openssl rand -hex 24 command entered at the Git Bash prompt before pressing Enter" >}}

3. Press **Enter**. The command prints a random string of **48 hexadecimal characters** on the next line, outlined in red in the example below. Use the string generated on your computer as the **webhook secret**, which you will store in /omniinbox/prod/webhook_secret in the following section.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/ssm-generated-secret-example.svg" alt="An abbreviated example of hexadecimal output, outlined in red below the openssl rand -hex 24 command" >}}

   The illustration shows an abbreviated example. When setting the webhook secret in Parameter Store, use **the string you generated on your own computer**.

4. When the $ prompt returns, press the **Up arrow** to recall `openssl rand -hex 24`, then press **Enter** again. Use this second string as the **origin secret**, which you will store in /omniinbox/prod/origin_verify_secret. Keep Git Bash open so you can copy both strings in the following steps: the first for the webhook and the second for the origin.

### Open the parameter form

1. Return to the **AWS console** tab in your browser. Type `Systems Manager` in the search bar at the top. Under **Services**, choose the **Systems Manager** result outlined in red in the screenshot.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/ssm-service.png" alt="The Systems Manager result outlined in red under Services in AWS console search" >}}

2. On the **AWS Systems Manager** page, scroll the left navigation pane down to **Application Tools**, then choose **Parameter Store**. If the navigation pane is hidden, open it using the menu icon at the upper left. If **Application Tools** is collapsed, select the arrow to the left of the group name.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/ssm-parameter-store.png" alt="Application Tools and Parameter Store outlined in red in the left navigation pane of Systems Manager" >}}

3. On the **Parameter Store** page, in the **My parameters** tab, choose **Create parameter** at the upper right of the table. The **Create parameter** form opens so you can enter the details in the next section.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/ssm-create-button.png" alt="The Create parameter button outlined in red at the upper right of the My parameters table" >}}

### Create the webhook secret parameter

1. On the **Create parameter** page, fill in **Parameter details**.

   - **Name**: Enter `/omniinbox/prod/webhook_secret`, including the leading slash.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/ssm-webhook-name.png" alt="The Name field outlined in red with /omniinbox/prod/webhook_secret in Parameter details" >}}

   - **Description – Optional**: In the field directly below, enter `Shared secret used by OmniInbox to validate Telegram webhook requests.`

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/ssm-webhook-edit-description.png" alt="The Description field outlined in red with the Telegram webhook validation description on the Edit parameter page for /omniinbox/prod/webhook_secret" >}}

   *The screenshot illustrates the Description field on the **Edit parameter** page for an existing parameter.*

2. Scroll down to **Tier** and select **Standard** on the left. If it already has the blue selection indicator shown in the screenshot, leave it selected.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/ssm-standard-tier.png" alt="The Tier heading and selected Standard option both outlined in red" >}}

3. Set the parameter type just below **Tier**.

   - **Type**: Select **SecureString** so the stored value is encrypted.
   - **Data type**: Keep **text**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/ssm-secure-string.png" alt="SecureString selected under Type, with Data type set to text below" >}}

4. Scroll down to **KMS key source** and check the key settings.

   - **KMS key source**: Keep **My current account** selected.
   - **KMS Key ID**: Keep the default key alias/aws/ssm, as shown in the red outline.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/ssm-kms-key.png" alt="My current account selected and the KMS Key ID field showing alias/aws/ssm outlined in red" >}}

5. Enter the webhook secret value.

   - **Value**: Paste the **first** string generated with openssl rand -hex 24 in the previous section. This is your 48-character hexadecimal webhook secret.
   - **Allowed pattern – Optional**: Leave empty.

   The value in the screenshot is masked with dots. When taking your own screenshot, redact the entire secret before saving it in the project.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/ssm-value-field.png" alt="The Value field outlined in red with the secret masked by dots; Allowed pattern below is empty" >}}

6. Scroll to the bottom of the form and choose **Create parameter** at the lower right to save. Back in **My parameters**, check the /omniinbox/prod/webhook_secret row.

   - **Tier**: **Standard**.
   - **Type**: **SecureString**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/ssm-webhook-create.png" alt="The Create parameter button outlined in red at the lower right of the form, with the secret value above masked" >}}

### Create and verify the remaining parameters

Create the remaining parameters by following the [webhook secret steps](#create-the-webhook-secret-parameter). Use the following settings for both parameters.

- **Tier**: **Standard**.
- **Type**: **SecureString**.
- **Data type**: **text**.
- **KMS key source**: **My current account**.
- **KMS Key ID**: alias/aws/ssm.

1. In **My parameters**, choose **Create parameter**.

   - **Name**: Enter `/omniinbox/prod/origin_verify_secret`.
   - **Description – Optional**: Enter `Shared secret used by OmniInbox to validate requests forwarded by CloudFront.`
   - **Value**: Paste the **second** string generated with openssl rand -hex 24.
   - Choose **Create parameter** to save.

2. In **My parameters**, choose **Create parameter**.

   - **Name**: Enter `/omniinbox/prod/telegram_bot_token`.
   - **Description – Optional**: Enter `Telegram bot token used by OmniInbox to send replies to customers.`
   - **Value**: Paste the token for the bot created through **BotFather**.
   - Choose **Create parameter** to save.

3. Return to **My parameters**. Find the three rows outlined in red in the screenshot (/omniinbox/prod/origin_verify_secret, /omniinbox/prod/telegram_bot_token, and /omniinbox/prod/webhook_secret). Check the following columns in all three rows.

   - **Tier**: **Standard**.
   - **Type**: **SecureString**.
   - **Data type**: **text**.

   If any row is missing, select the refresh button above the table.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/ssm-parameters-list.png" alt="The origin_verify_secret, telegram_bot_token, and webhook_secret rows outlined in red in My parameters, all showing Tier Standard, Type SecureString, and Data type text" >}}

## 3. Grant permissions to Lambda and API Gateway

### Create the webhook intake Lambda role

The omni-webhook-ingest function will use omni-ingest-role to read two verification parameters, send messages to SQS, and write logs. In this section, create the Lambda role and attach the AWSLambdaBasicExecutionRole logging policy. Permissions to read Parameter Store and send messages to SQS will be added in the next section.

1. Enter <code data-copy>IAM</code> in the AWS console search bar. Under **Services**, choose the **IAM** result outlined in red.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-open-service.png" alt="The IAM result outlined in red under Services in AWS console search" >}}

2. In the IAM navigation pane, choose **Roles**. On the role list page, choose **Create role** at the upper right.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-roles-create-button.png" alt="Roles in the left navigation pane and Create role at the upper right both outlined in red" >}}

3. On **Select trusted entity**, choose the service that can use the role.

   - **Trusted entity type**: Select **AWS service**.
   - **Service or use case**: In the **Use case** panel below, choose **Lambda** from the list.
   - **Use case**: Keep the **Lambda** option selected.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-lambda-trusted-entity.png" alt="AWS service selected under Trusted entity type and Lambda selected under Service or use case" >}}

4. Scroll to the bottom of the page, check that the **Lambda** option still has the blue selection indicator, then choose **Next** at the lower right to open **Add permissions**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-next-permissions.png" alt="The Lambda use case selected, with the Next button at the lower right outlined in red" >}}

5. On **Add permissions**, select the logging policy for Lambda.

   - Keep **Use existing policy** selected.
   - **Permissions policies**: Enter `AWSLambdaBasicExecutionRole` in the search field.
   - **Select the checkbox at the start of this policy row**. Check that the checkbox has a blue check mark and the row is highlighted, as shown in the screenshot.
   - Choose **Next** at the lower right to open **Name, review, and create**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-logging-policy-search.png" alt="AWSLambdaBasicExecutionRole selected, with the search field, checked policy checkbox, and Next button outlined in red" >}}

6. In **Role details**, fill in the role information.

   - **Role name**: Enter `omni-ingest-role`.
   - **Description**: Keep the default description shown in the screenshot.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-ingest-name.png" alt="The Role name field outlined in red with omni-ingest-role on the Name, review, and create page" >}}

7. Scroll down and review the configuration before creating the role.

   - **Trust policy**: Check that it lists lambda.amazonaws.com.
   - **Step 2: Add permissions**: Find AWSLambdaBasicExecutionRole in the **Permissions policy summary** table. Check that **Type** is **AWS managed** and **Attached as** is **Permissions policy**, as shown in the screenshot.
   - Once the role name, trusted service, and logging policy are correct, choose **Create role** at the lower right.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-review-create-role.png" alt="Permissions policy summary showing AWSLambdaBasicExecutionRole added, with the policy name and Create role button outlined in red" >}}

### Attach a policy to the new role

Add the omni-ingest-permissions inline policy so the role can send messages to the omni-inbound-queue queue and read the webhook_secret and origin_verify_secret parameters in Parameter Store.

1. In **Roles**, enter `omni-ingest-role` in the search box, then choose the role name in the results to open its details.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-open-ingest.png" alt="Search box and omni-ingest-role link in the Roles list outlined in red" >}}

2. Choose the **Permissions** tab. The **Permissions policies (1)** table lists the AWSLambdaBasicExecutionRole logging policy with **Type** set to **AWS managed**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-permissions-tab.png" alt="Permissions tab and AWSLambdaBasicExecutionRole policy attached to omni-ingest-role" >}}

3. Open **Add permissions** at the upper right of the policy table.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-add-permissions.png" alt="Add permissions menu on the Permissions tab" >}}

4. From that menu, choose **Create inline policy**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-create-inline.png" alt="Create inline policy in the open menu" >}}

5. At **Specify permissions**, choose **JSON** in the **Policy editor** to enter the policy contents.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-select-json.png" alt="JSON tab in the policy editor" >}}

6. Open the account menu in the upper right of the console. Copy the 12-digit **Account ID**, then close the menu to return to the editor.

7. Copy the JSON below from the opening { to the closing }, replace the editor contents with it, and substitute the account ID you just copied for all three occurrences of &lt;ACCOUNT_ID&gt;.

   <a id="omni-ingest-permissions"></a>

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Sid": "SendToInboundQueueOnly",
         "Effect": "Allow",
         "Action": ["sqs:SendMessage"],
         "Resource": "arn:aws:sqs:ap-southeast-2:<ACCOUNT_ID>:omni-inbound-queue"
       },
       {
         "Sid": "ReadWebhookAndOriginSecrets",
         "Effect": "Allow",
         "Action": ["ssm:GetParameter"],
         "Resource": [
           "arn:aws:ssm:ap-southeast-2:<ACCOUNT_ID>:parameter/omniinbox/prod/webhook_secret",
           "arn:aws:ssm:ap-southeast-2:<ACCOUNT_ID>:parameter/omniinbox/prod/origin_verify_secret"
         ]
       }
     ]
   }
   ```

8. Scroll to the bottom of the page. Once the editor shows **Errors: 0**, choose **Next** at the lower right to proceed to **Review and create**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-inline-next.png" alt="End of the pasted JSON, Errors: 0 status, and Next button outlined in red" >}}

9. Under **Policy details**, enter `omni-ingest-permissions` in **Policy name**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-inline-name.png" alt="Policy name field showing omni-ingest-permissions" >}}

10. Scroll to **Permissions defined in this policy**. Check the **Access level** column for each service.

    - **SQS**: **Limited: Write**.
    - **Systems Manager**: **Limited: Read**.
    - Choose **Create policy** at the lower right.

    {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-inline-save.png" alt="SQS Limited: Write and Systems Manager Limited: Read permissions table, with Create policy outlined in red" >}}

11. The console returns to the role page and displays **Policy omni-ingest-permissions created.** On the **Permissions** tab, check the types of both policies in the **Permissions policies (2)** table.

    - AWSLambdaBasicExecutionRole: **AWS managed**.
    - omni-ingest-permissions: **Customer inline**.

    {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-ingest-permissions-summary.png" alt="Policy creation success message and both AWSLambdaBasicExecutionRole and omni-ingest-permissions on the Permissions tab" >}}

12. Choose **Trust relationships**. Under **Trusted entities**, check that **Service** inside **Principal** is set to lambda.amazonaws.com, confirming that Lambda can assume this role.

    {{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-trust-tab.png" alt="Trust relationships tab and the Service field set to lambda.amazonaws.com outlined in red" >}}

### Create roles for the other four Lambda functions

Follow the same steps you used for omni-ingest-role. Use the **Role name** and **Policy name** from the same row. Select the JSON link in the table to jump to its JSON.

| Lambda function | Role name | Policy name (JSON template) |
| --- | --- | --- |
| omni-message-normalizer | `omni-normalizer-role` | `omni-normalizer-permissions` · [JSON](#omni-normalizer-permissions) |
| omni-api-handler | `omni-api-role` | `omni-api-permissions` · [JSON](#omni-api-permissions) |
| omni-ws-handler | `omni-ws-role` | `omni-ws-permissions` · [JSON](#omni-ws-permissions) |
| omni-outbound-sender | `omni-outbound-role` | `omni-outbound-permissions` · [JSON](#omni-outbound-permissions) |

1. In **IAM → Roles → Create role**, configure the Lambda role.

   - **Trusted entity type**: Choose **AWS service**.
   - **Use case**: Choose **Lambda**.
   - **Add permissions**: Choose **Use existing policy** then search for and select `AWSLambdaBasicExecutionRole` for logging.

2. Choose **Next** to enter the role details.

   - **Role name**: Enter the name from the table.
   - **Description**: Keep the default description.
   - Choose **Create role**.

3. Open the new role and choose **Permissions → Add permissions → Create inline policy → JSON**.

   - Paste the template from the same row in the table. The templates use the ap-southeast-2 Region.
   - Replace every &lt;ACCOUNT_ID&gt; with your 12-digit account ID.

4. Choose **Next** to name the policy.

   - **Policy name**: Enter the policy name from the same row in the table.
   - Choose **Create policy**.

#### omni-normalizer-permissions {#omni-normalizer-permissions}

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ConsumeInboundQueue",
      "Effect": "Allow",
      "Action": ["sqs:ReceiveMessage", "sqs:DeleteMessage", "sqs:GetQueueAttributes"],
      "Resource": "arn:aws:sqs:ap-southeast-2:<ACCOUNT_ID>:omni-inbound-queue"
    },
    {
      "Sid": "ReadWriteCoreTables",
      "Effect": "Allow",
      "Action": ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:UpdateItem"],
      "Resource": [
        "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniIdempotency",
        "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniMessages",
        "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniConversations"
      ]
    },
    {
      "Sid": "BroadcastConnectionsOnly",
      "Effect": "Allow",
      "Action": ["dynamodb:Scan", "dynamodb:DeleteItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniWSConnections"
    }
  ]
}
```

#### omni-api-permissions {#omni-api-permissions}

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ConversationsReadUpdateQuery",
      "Effect": "Allow",
      "Action": ["dynamodb:GetItem", "dynamodb:UpdateItem", "dynamodb:Query"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniConversations"
    },
    {
      "Sid": "QueryConversationIndex",
      "Effect": "Allow",
      "Action": ["dynamodb:Query"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniConversations/index/gsi-all-by-time"
    },
    {
      "Sid": "ReadOriginSecret",
      "Effect": "Allow",
      "Action": ["ssm:GetParameter"],
      "Resource": "arn:aws:ssm:ap-southeast-2:<ACCOUNT_ID>:parameter/omniinbox/prod/origin_verify_secret"
    },
    {
      "Sid": "ReadMessageHistory",
      "Effect": "Allow",
      "Action": ["dynamodb:Query"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniMessages"
    },
    {
      "Sid": "IssueWebSocketTicket",
      "Effect": "Allow",
      "Action": ["dynamodb:PutItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniIdempotency"
    },
    {
      "Sid": "BroadcastConnectionsOnly",
      "Effect": "Allow",
      "Action": ["dynamodb:Scan", "dynamodb:DeleteItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniWSConnections"
    }
  ]
}
```

#### omni-ws-permissions {#omni-ws-permissions}

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ManageConnectionRecords",
      "Effect": "Allow",
      "Action": ["dynamodb:PutItem", "dynamodb:DeleteItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniWSConnections"
    },
    {
      "Sid": "ConsumeWebSocketTicket",
      "Effect": "Allow",
      "Action": ["dynamodb:DeleteItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniIdempotency"
    }
  ]
}
```

#### omni-outbound-permissions {#omni-outbound-permissions}

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ReadTelegramAndOriginSecrets",
      "Effect": "Allow",
      "Action": ["ssm:GetParameter"],
      "Resource": [
        "arn:aws:ssm:ap-southeast-2:<ACCOUNT_ID>:parameter/omniinbox/prod/telegram_bot_token",
        "arn:aws:ssm:ap-southeast-2:<ACCOUNT_ID>:parameter/omniinbox/prod/origin_verify_secret"
      ]
    },
    {
      "Sid": "ConversationsReadUpdate",
      "Effect": "Allow",
      "Action": ["dynamodb:GetItem", "dynamodb:UpdateItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniConversations"
    },
    {
      "Sid": "MessagesReadWrite",
      "Effect": "Allow",
      "Action": ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:UpdateItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniMessages"
    },
    {
      "Sid": "BroadcastConnectionsOnly",
      "Effect": "Allow",
      "Action": ["dynamodb:Scan", "dynamodb:DeleteItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:<ACCOUNT_ID>:table/OmniWSConnections"
    }
  ]
}
```

#### Verify all five Lambda roles

In **IAM → Roles**, search for <code data-copy>omni-</code>. Find the four roles from the table and omni-ingest-role. All five rows should show **AWS Service: lambda** under **Trusted entities**.

{{< workshop-screenshot src="images/5-Workshop/5-3-1/iam-verify-lambda-roles.png" alt="IAM Roles filtered by omni- showing five matches, all with Lambda as the trusted service" >}}

Open the **Permissions** tab for each role to check its logging policy and corresponding inline policy.

#### Add WebSocket push permission after section 5.3.4 {#lambda-websocket-push-permission}

After creating the WebSocket API and its prod stage in section 5.3.4, go to **IAM → Roles**. Search for `omni-normalizer-role`, `omni-api-role`, and `omni-outbound-role` in turn. For each role, open its inline policy, choose **Edit → JSON**, and edit directly in the JSON editor.

1. Find **BroadcastConnectionsOnly**, the last block in the **Statement** array in the policy templates above. Add a comma immediately after its closing `}` so the line ends in `},`.
2. Press **Enter** after the comma and paste the entire JSON block below, immediately before the `]` that closes the **Statement** array.

```json
{
  "Sid": "PushToWebSocketClients",
  "Effect": "Allow",
  "Action": ["execute-api:ManageConnections"],
  "Resource": "arn:aws:execute-api:ap-southeast-2:<ACCOUNT_ID>:<WS_API_ID>/prod/POST/@connections/*"
}
```

Replace the two placeholders in the JSON template.

- &lt;ACCOUNT_ID&gt;: Replace with your account ID.
- &lt;WS_API_ID&gt;: Replace with the ID of the WebSocket API you created.

When the editor shows **Errors: 0**, choose **Next** and save your changes.

### Create a role for API Gateway logging

1. In **IAM → Roles**, choose **Create role** at the upper right.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/apigw-create-role.png" alt="Roles in the IAM navigation pane and the Create role button" >}}

2. Under **Select trusted entity**, configure the role for API Gateway.

   - **Trusted entity type**: Choose **AWS service**.
   - **Service or use case**: Choose **API Gateway**.
   - **Use case**: Select **API Gateway** below.
   - Choose **Next**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/apigw-use-case.png" alt="AWS service and the API Gateway use case selected for CloudWatch Logs" >}}

3. Under **Add permissions**, check the policy listed by IAM.

   - **Policy name**: AmazonAPIGatewayPushToCloudWatchLogs.
   - **Type**: **AWS managed**.
   - Choose **Next**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/apigw-logs-policy.png" alt="AmazonAPIGatewayPushToCloudWatchLogs in the Permissions policies table" >}}

4. Under **Role details**, fill in the role information.

   - **Role name**: Enter `omni-apigw-cloudwatch-role`.
   - **Description**: Keep the default description, Allows API Gateway to push logs to CloudWatch Logs.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/apigw-name.png" alt="Role name and default logging description on the Name, review, and create screen" >}}

5. Scroll to **Permissions policy summary**. Check that AmazonAPIGatewayPushToCloudWatchLogs shows **Permissions policy** under **Attached as**, then choose **Create role**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/apigw-save.png" alt="Permissions policy summary and the Create role button at the bottom of the page" >}}

6. In **Roles**, search for `omni-apigw-cloudwatch-role` and open the role. Under **Summary**, choose the copy icon next to **ARN** and save the ARN for the logging configuration in section 5.3.7.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/09-iam-apigw-logging-role.png" alt="ARN field and copy icon on the API Gateway role details page" >}}

7. Open **Trust relationships**. Under **Trusted entities**, check that Principal.Service is apigateway.amazonaws.com.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/apigw-trust.png" alt="Trust policy showing apigateway.amazonaws.com in the Service field" >}}

8. Return to **Roles** and search for <code data-copy>omni-</code>. Check the **Trusted entities** column for the six roles.

   - omni-apigw-cloudwatch-role: **AWS Service: apigateway**.
   - Five Lambda roles: **AWS Service: lambda**.

   {{< workshop-screenshot src="images/5-Workshop/5-3-1/10-iam-roles-list-verify.png" alt="Roles filtered by omni- showing one API Gateway role and five Lambda roles" >}}
