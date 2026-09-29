export function emailVerificationTemplate({
    firstName,
    verificationUrl,
  }: {
    firstName?: string | null;
    verificationUrl: string;
  }) {
    return {
      subject: 'Verify your HomeBridge email address',
  
      text: `
  Hello ${firstName ?? 'there'},
  
  Welcome to HomeBridge.
  
  Please verify your email address by visiting:
  
  ${verificationUrl}
  
  This verification link expires in 24 hours.
  
  If you did not create a HomeBridge account, you can safely ignore this email.
  
  Regards,
  The HomeBridge Team
  `,
  
      html: `
  <!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Verify your email</title>
  </head>
  
  <body style="margin:0;padding:0;background:#f5f7fa;font-family:Arial,sans-serif;">
    <div style="max-width:600px;margin:40px auto;background:#ffffff;padding:40px;border-radius:8px;">
  
      <h1 style="margin-top:0;">
        Welcome to HomeBridge
      </h1>
  
      <p>
        Hello ${firstName ?? 'there'},
      </p>
  
      <p>
        Thanks for creating your HomeBridge account.
        Please verify your email address to continue.
      </p>
  
      <p style="margin:30px 0;">
        <a
          href="${verificationUrl}"
          style="
            display:inline-block;
            padding:12px 24px;
            background:#111827;
            color:#ffffff;
            text-decoration:none;
            border-radius:6px;
          "
        >
          Verify Email
        </a>
      </p>
  
      <p>
        This verification link expires in 24 hours.
      </p>
  
      <p>
        If you did not create a HomeBridge account,
        you can safely ignore this email.
      </p>
  
      <p>
        Regards,<br />
        The HomeBridge Team
      </p>
  
    </div>
  </body>
  </html>
  `,
    };
  }