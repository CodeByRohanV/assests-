package com.register.example.service;

import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    @Autowired(required = false)
    private JavaMailSender mailSender;

    @Value("${spring.mail.username:noreply@scaloz.com}")
    private String fromEmail;

    @Async
    public void sendHtmlEmail(String toEmail, String subject, String bodyHtml) {
        sendHtmlEmail(toEmail, subject, bodyHtml, null);
    }

    @Async
    public void sendHtmlEmail(String toEmail, String subject, String bodyHtml, String tenantId) {
        if (toEmail == null || toEmail.trim().isEmpty()) {
            log.warn("[EMAIL] No recipient email specified. Skipping email with subject: {}", subject);
            return;
        }

        if (mailSender == null) {
            log.info("[EMAIL_MOCK] Mail sender not configured. Logged email to: {} | Subject: {} | Tenant: {}", 
                     toEmail, subject, tenantId);
            return;
        }

        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(fromEmail);
            helper.setTo(toEmail);
            helper.setSubject(subject);
            helper.setText(bodyHtml, true);

            mailSender.send(message);
            log.info("[EMAIL] Successfully sent email to: {} | Subject: {}", toEmail, subject);
        } catch (Exception e) {
            log.error("[EMAIL_ERROR] Failed to send email to: {}. Reason: {}", toEmail, e.getMessage());
        }
    }
}
