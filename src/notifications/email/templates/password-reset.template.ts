export function passwordResetTemplate({
    firstName,
    resetUrl,
  }: {
    firstName?: string | null;
    resetUrl: string;
  }) {
    return {
      subject: 'Reset your HomeBridge password',
  
      text: `
  Hello ${firstName ?? 'there'},
  
  We received a request to reset your HomeBridge password.
  
  Reset your password here:
  
  ${resetUrl}
  
  This link expires in 30 minutes.
  
  If you did not request a password reset, you can safely ignore this email.
  
  Regards,
  The HomeBridge Team
  `,
  
      html: `
  <!DOCTYPE html>
  <html>
  <body style="font-family:Arial,sans-serif;background:#f5f7fa;padding:40px;">
  
  <div style="
    max-width:600px;
    margin:auto;
    background:#ffffff;
    padding:40px;
    border-radius:8px;
  ">
  
  <h1>Reset your password</h1>
  
  <p>
  Hello ${firstName ?? 'there'},
  </p>
  
  <p>
  We received a request to reset your HomeBridge password.
  </p>
  
  <p style="margin:30px 0;">
  <a
    href="${resetUrl}"
    style="
      display:inline-block;
      padding:12px 24px;
      background:#111827;
      color:white;
      text-decoration:none;
      border-radius:6px;
    "
  >
  Reset Password
  </a>
  </p>
  
  <p>
  This link expires in 30 minutes.
  </p>
  
  <p>
  If you did not request this, you can safely ignore this email.
  </p>
  
  <p>
  Regards,<br>
  The HomeBridge Team
  </p>
  
  </div>
  
  </body>
  </html>
  `,
    };
  }