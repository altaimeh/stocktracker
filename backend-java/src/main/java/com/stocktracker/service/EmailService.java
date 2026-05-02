package com.stocktracker.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

@Slf4j
@Service
public class EmailService {

    private final JavaMailSender mailSender;

    @Value("${app.frontend-url}")
    private String frontendUrl;

    @Value("${spring.mail.username:}")
    private String fromEmail;

    @Value("${spring.mail.password:}")
    private String mailPassword;

    @Value("${app.email.enabled:false}")
    private boolean emailEnabled;

    public EmailService(JavaMailSender mailSender) {
        this.mailSender = mailSender;
    }

    /**
     * Returns true if SMTP credentials are actually configured.
     */
    public boolean isEmailConfigured() {
        return emailEnabled
            && fromEmail != null && !fromEmail.isBlank()
            && !fromEmail.equals("noreply@stocktracker.com")
            && !fromEmail.equals("your-email@gmail.com")
            && mailPassword != null && !mailPassword.isBlank()
            && !mailPassword.equals("changeme")
            && !mailPassword.equals("your-app-password");
    }

    @Async
    public void sendActivationEmail(String toEmail, String firstName, String activationToken) {
        String activationUrl = frontendUrl + "/activate?token=" + activationToken;

        if (!isEmailConfigured()) {
            // Dev mode: log the activation link so the developer can use it directly
            log.warn("╔══════════════════════════════════════════════════════════╗");
            log.warn("║  EMAIL NOT CONFIGURED — DEV MODE ACTIVATION LINK        ║");
            log.warn("╠══════════════════════════════════════════════════════════╣");
            log.warn("║  User:  {}",  toEmail);
            log.warn("║  Link:  {}", activationUrl);
            log.warn("╚══════════════════════════════════════════════════════════╝");
            return;
        }

        try {
            var message = mailSender.createMimeMessage();
            var helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(fromEmail);
            helper.setTo(toEmail);
            helper.setSubject("Activate Your StockTracker Account");
            helper.setText(buildActivationHtml(firstName, activationUrl), true);
            mailSender.send(message);
            log.info("Activation email sent to: {}", toEmail);
        } catch (Exception e) {
            log.error("Failed to send activation email to {}: {}", toEmail, e.getMessage());
            log.warn("DEV FALLBACK — Activation link: {}", activationUrl);
        }
    }

    @Async
    public void sendWelcomeEmail(String toEmail, String firstName) {
        if (!isEmailConfigured()) return;
        try {
            var message = mailSender.createMimeMessage();
            var helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(fromEmail);
            helper.setTo(toEmail);
            helper.setSubject("Welcome to StockTracker Pro!");
            helper.setText("""
                <html><body style="background:#0a0a0a;font-family:Arial,sans-serif;color:#f0fdf4;padding:40px;">
                <h2 style="color:#22c55e;">Account Activated, %s!</h2>
                <p>Your StockTracker Pro account is now active.</p>
                <a href="%s" style="color:#4ade80;">Go to Dashboard →</a>
                </body></html>
                """.formatted(firstName, frontendUrl), true);
            mailSender.send(message);
        } catch (Exception e) {
            log.warn("Could not send welcome email: {}", e.getMessage());
        }
    }

    private String buildActivationHtml(String firstName, String activationUrl) {
        return """
            <!DOCTYPE html>
            <html><head><meta charset="UTF-8"></head>
            <body style="margin:0;padding:0;background:#0a0a0a;font-family:'Helvetica Neue',Arial,sans-serif;">
              <table width="100%%" cellpadding="0" cellspacing="0" style="background:#0a0a0a;padding:40px 20px;">
                <tr><td align="center">
                  <table width="580" cellpadding="0" cellspacing="0" style="background:#111;border:1px solid #1e3a2f;border-radius:12px;overflow:hidden;">
                    <tr>
                      <td style="background:linear-gradient(135deg,#0d2818,#0a3d20);padding:36px;text-align:center;border-bottom:1px solid #1e3a2f;">
                        <div style="font-size:26px;font-weight:700;color:#22c55e;letter-spacing:2px;">📈 STOCKTRACKER PRO</div>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:40px 36px;">
                        <h2 style="color:#f0fdf4;margin:0 0 14px;font-size:22px;">Welcome, %s! 👋</h2>
                        <p style="color:#86efac;margin:0 0 24px;font-size:15px;line-height:1.6;">
                          Click below to activate your StockTracker Pro account and start tracking markets.
                        </p>
                        <div style="text-align:center;margin:28px 0;">
                          <a href="%s" style="display:inline-block;background:linear-gradient(135deg,#16a34a,#22c55e);color:#fff;text-decoration:none;padding:15px 44px;border-radius:8px;font-size:15px;font-weight:600;">
                            ACTIVATE ACCOUNT →
                          </a>
                        </div>
                        <p style="color:#4b7a5a;font-size:12px;text-align:center;margin:0;">
                          Link expires in 24 hours. If you didn't register, ignore this email.
                        </p>
                      </td>
                    </tr>
                  </table>
                </td></tr>
              </table>
            </body></html>
            """.formatted(firstName, activationUrl);
    }
}
