package com.register.example.scheduler;

import com.register.example.entity.AssetAllocation;
import com.register.example.entity.AssetMaster;
import com.register.example.entity.Employee;
import com.register.example.repository.AssetAllocationRepository;
import com.register.example.repository.EmployeeRepository;
import com.register.example.service.EmailService;
import com.register.example.service.NotificationService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;

@Component
public class AssetReturnReminderScheduler {

    @Autowired
    private AssetAllocationRepository assetAllocationRepository;

    @Autowired
    private EmployeeRepository employeeRepository;

    @Autowired
    private com.register.example.repository.TenantRepository tenantRepository;

    @Autowired
    private EmailService emailService;

    @Autowired
    private NotificationService notificationService;

    /**
     * Scheduled task to send asset return reminders.
     * Runs every day at 9:00 AM.
     * Targets assets due for return within the next 7 days.
     */
    @Scheduled(cron = "0 0 9 * * ?", zone = "Asia/Kolkata")
    @net.javacrumbs.shedlock.spring.annotation.SchedulerLock(
            name = "AssetReturnReminderScheduler_sendAssetReturnReminders",
            lockAtLeastFor = "1m",
            lockAtMostFor = "30m"
    )
    public void sendAssetReturnReminders() {
        LocalDate today = LocalDate.now(java.time.ZoneId.of("Asia/Kolkata"));
        LocalDate sevenDaysLater = today.plusDays(7);

        System.out.println("⏳ Starting Asset Return Reminder Check for period: " + today + " to " + sevenDaysLater);

        List<AssetAllocation> upcomingReturns = assetAllocationRepository
                .findByReturnDateIsNullAndExpectedReturnDateBetween(today, sevenDaysLater);

        if (upcomingReturns.isEmpty()) {
            System.out.println("ℹ️ No assets due for return in the next week.");
            return;
        }

        for (AssetAllocation allocation : upcomingReturns) {
            try {
                sendRemindersForAllocation(allocation);
            } catch (Exception e) {
                System.err.println("❌ Failed to send reminders for allocation ID: " + allocation.getAllocationId() + " - " + e.getMessage());
            }
        }
        
        System.out.println("✅ Asset Return Reminder task completed.");
    }

    private void sendRemindersForAllocation(AssetAllocation allocation) {
        Employee employee = allocation.getEmployee();
        if (employee == null) {
            return;
        }
        if (employee.getActive() != null && !"yes".equalsIgnoreCase(employee.getActive().trim())) {
            return;
        }

        final String assetName = resolveAssetName(allocation.getAsset());
        final String assetTag = allocation.getAsset() != null ? allocation.getAsset().getAssetTag() : "N/A";
        LocalDate returnDate = allocation.getExpectedReturnDate();
        final String formattedReturnDate = returnDate != null ? returnDate.format(DateTimeFormatter.ofPattern("dd-MM-yyyy")) : "N/A";

        sendEmployeeReminders(employee, assetTag, assetName, formattedReturnDate);
        sendAllocatorReminders(employee, allocation.getApprovedBy(), assetTag, assetName, formattedReturnDate);
    }

    private String resolveAssetName(AssetMaster asset) {
        if (asset == null) {
            return "Asset";
        }
        String tempAssetName = null;
        if (asset.getDynamicValues() != null) {
            tempAssetName = getDynamicValueCaseInsensitive(asset.getDynamicValues(), "Asset Model Name");
            if (tempAssetName == null || tempAssetName.isEmpty()) {
                tempAssetName = getDynamicValueCaseInsensitive(asset.getDynamicValues(), "Model");
            }
        }
        if (tempAssetName == null || tempAssetName.isEmpty()) {
            if (asset.getSubCategory() != null) {
                tempAssetName = asset.getSubCategory().getName();
            } else if (asset.getCategory() != null) {
                tempAssetName = asset.getCategory().getName();
            }
        }
        return (tempAssetName != null && !tempAssetName.isEmpty()) ? tempAssetName : "Asset";
    }

    private void sendEmployeeReminders(Employee employee, String assetTag, String assetName, String formattedReturnDate) {
        String subject = "Reminder: Asset Return Due Soon - " + assetTag;

        String tenantId = employee.getTenantId();
        com.register.example.entity.Tenant tenant = (tenantId != null && tenantRepository != null) 
                ? tenantRepository.findByTenantId(tenantId).orElse(null) : null;
        String resolvedCompanyName = (tenant != null && tenant.getTenantName() != null) ? tenant.getTenantName() : "our company";

        String emailBodyHtml = String.format(
            "<div style=\"font-family: Arial, sans-serif; font-size: 14px; line-height: 1.6; color: #333333;\">\n" +
            "  <p style=\"margin-top: 0;\">Dear %s %s,</p>\n" +
            "  <p>This is a friendly reminder that the asset assigned to you is due for return. Please find the asset details below:</p>\n" +
            "  <table style=\"width: 100%%; border-collapse: collapse; margin: 20px 0; border: 1px solid #dddddd; background-color: #f9f9f9;\">\n" +
            "    <thead>\n" +
            "      <tr style=\"background-color: #f2f2f2;\">\n" +
            "        <th colspan=\"2\" style=\"padding: 12px 15px; border-bottom: 1px solid #dddddd; text-align: left; font-size: 15px; color: #333333;\">Asset Details</th>\n" +
            "      </tr>\n" +
            "    </thead>\n" +
            "    <tbody>\n" +
            "      <tr>\n" +
            "        <td style=\"padding: 12px 15px; border-bottom: 1px solid #dddddd; font-weight: bold; color: #555555; width: 35%%;\">Asset Tag</td>\n" +
            "        <td style=\"padding: 12px 15px; border-bottom: 1px solid #dddddd; color: #333333;\">%s</td>\n" +
            "      </tr>\n" +
            "      <tr>\n" +
            "        <td style=\"padding: 12px 15px; border-bottom: 1px solid #dddddd; font-weight: bold; color: #555555;\">Model</td>\n" +
            "        <td style=\"padding: 12px 15px; border-bottom: 1px solid #dddddd; color: #333333;\">%s</td>\n" +
            "      </tr>\n" +
            "      <tr>\n" +
            "        <td style=\"padding: 12px 15px; font-weight: bold; color: #555555;\">Expected Return Date</td>\n" +
            "        <td style=\"padding: 12px 15px; color: #333333;\">%s</td>\n" +
            "      </tr>\n" +
            "    </tbody>\n" +
            "  </table>\n" +
            "  <p>Kindly ensure that the asset is returned on or before the expected return date. You can review the asset details and complete the return process through the Asset Management module in your Scaloz People.</p>\n" +
            "  <p>If you have already returned the asset, please disregard this reminder. Should you have any questions or require assistance, please contact the IT Asset Management Team.</p>\n" +
            "  <p>Thank you for your cooperation.</p>\n" +
            "  <p style=\"margin-bottom: 0;\">\n" +
            "    Best Regards,<br/>\n" +
            "    <strong>IT Team</strong><br/>\n" +
            "    <strong>%s</strong>\n" +
            "  </p>\n" +
            "  <hr style=\"border: none; border-top: 1px solid #dddddd; margin: 20px 0 10px 0;\" />\n" +
            "  <p style=\"font-size: 11px; color: #888888; margin: 0; line-height: 1.4;\">\n" +
            "    This is an automated notification from Scaloz People. Please do not reply to this email.\n" +
            "  </p>\n" +
            "</div>",
            employee.getFirstName(), employee.getLastName(),
            assetTag, assetName, formattedReturnDate, resolvedCompanyName
        );

        if (employee.getEmail() != null && !employee.getEmail().isEmpty()) {
            emailService.sendHtmlEmail(employee.getEmail(), subject, emailBodyHtml, tenantId);
        }
        notificationService.sendWorkflowNotification(employee.getEmployeeId(), 
            "This is a reminder that your assigned asset (" + assetTag + ") is due for return on " + formattedReturnDate + ".");
    }

    private void sendAllocatorReminders(Employee employee, String allocatorId, String assetTag, String assetName, String formattedReturnDate) {
        if (allocatorId == null || allocatorId.trim().isEmpty()) {
            return;
        }
        employeeRepository.findByEmployeeId(allocatorId.trim()).ifPresent(allocator -> {
            if (allocator.getActive() != null && !"yes".equalsIgnoreCase(allocator.getActive().trim())) {
                return;
            }
            String allocatorSubject = "Reminder: Asset Return Due for Employee " + getDisplayEmployeeId(employee.getEmployeeId());
            
            String tenantId = allocator.getTenantId();
            com.register.example.entity.Tenant tenant = (tenantId != null && tenantRepository != null) 
                    ? tenantRepository.findByTenantId(tenantId).orElse(null) : null;
            String resolvedCompanyName = (tenant != null && tenant.getTenantName() != null) ? tenant.getTenantName() : "our company";

            String allocatorBodyHtml = String.format(
                "<div style=\"font-family: Arial, sans-serif; font-size: 14px; line-height: 1.6; color: #333333;\">\n" +
                "  <p style=\"margin-top: 0;\">Dear %s %s,</p>\n" +
                "  <p>This is a friendly reminder that an asset allocated by you is due for return. Please find the allocation details below:</p>\n" +
                "  <table style=\"width: 100%%; border-collapse: collapse; margin: 20px 0; border: 1px solid #dddddd; background-color: #f9f9f9;\">\n" +
                "    <thead>\n" +
                "      <tr style=\"background-color: #f2f2f2;\">\n" +
                "        <th colspan=\"2\" style=\"padding: 12px 15px; border-bottom: 1px solid #dddddd; text-align: left; font-size: 15px; color: #333333;\">Allocation Details</th>\n" +
                "      </tr>\n" +
                "    </thead>\n" +
                "    <tbody>\n" +
                "      <tr>\n" +
                "        <td style=\"padding: 12px 15px; border-bottom: 1px solid #dddddd; font-weight: bold; color: #555555; width: 35%%;\">Employee</td>\n" +
                "        <td style=\"padding: 12px 15px; border-bottom: 1px solid #dddddd; color: #333333;\">%s %s (%s)</td>\n" +
                "      </tr>\n" +
                "      <tr>\n" +
                "        <td style=\"padding: 12px 15px; border-bottom: 1px solid #dddddd; font-weight: bold; color: #555555;\">Asset Tag</td>\n" +
                "        <td style=\"padding: 12px 15px; border-bottom: 1px solid #dddddd; color: #333333;\">%s</td>\n" +
                "      </tr>\n" +
                "      <tr>\n" +
                "        <td style=\"padding: 12px 15px; border-bottom: 1px solid #dddddd; font-weight: bold; color: #555555;\">Model</td>\n" +
                "        <td style=\"padding: 12px 15px; border-bottom: 1px solid #dddddd; color: #333333;\">%s</td>\n" +
                "      </tr>\n" +
                "      <tr>\n" +
                "        <td style=\"padding: 12px 15px; font-weight: bold; color: #555555;\">Expected Return Date</td>\n" +
                "        <td style=\"padding: 12px 15px; color: #333333;\">%s</td>\n" +
                "      </tr>\n" +
                "    </tbody>\n" +
                "  </table>\n" +
                "  <p>Kindly coordinate with the employee to ensure the asset is returned on or before the expected return date and that the return process is completed through the Asset Management module.</p>\n" +
                "  <p>If the asset has already been returned or the return process has been initiated, please disregard this reminder.</p>\n" +
                "  <p>Thank you for your cooperation.</p>\n" +
                "  <p style=\"margin-bottom: 0;\">\n" +
                "    Best Regards,<br/>\n" +
                "    <strong>IT Department</strong><br/>\n" +
                "    <strong>%s</strong>\n" +
                "  </p>\n" +
                "  <hr style=\"border: none; border-top: 1px solid #dddddd; margin: 20px 0 10px 0;\" />\n" +
                "  <p style=\"font-size: 11px; color: #888888; margin: 0; line-height: 1.4;\">\n" +
                "    This is an automated notification from Scaloz People. Please do not reply to this email.\n" +
                "  </p>\n" +
                "</div>",
                allocator.getFirstName(), allocator.getLastName(),
                employee.getFirstName(), employee.getLastName(), getDisplayEmployeeId(employee.getEmployeeId()),
                assetTag, assetName, formattedReturnDate, resolvedCompanyName
            );

            if (allocator.getEmail() != null && !allocator.getEmail().isEmpty()) {
                emailService.sendHtmlEmail(allocator.getEmail(), allocatorSubject, allocatorBodyHtml, tenantId);
            }
            notificationService.sendWorkflowNotification(allocator.getEmployeeId(), 
                "This is a reminder that asset " + assetTag + ", allocated to " + getDisplayEmployeeId(employee.getEmployeeId()) + ", is due for return on " + formattedReturnDate + ".");
        });
    }

    private String getDisplayEmployeeId(String id) {
        if (id == null) return "";
        if (id.contains("_")) {
            return id.substring(id.lastIndexOf("_") + 1);
        }
        if (id.contains("-")) {
            return id.substring(id.lastIndexOf("-") + 1);
        }
        return id;
    }

    private String getDynamicValueCaseInsensitive(java.util.Map<String, String> map, String key) {
        if (map == null || key == null) return null;
        return map.keySet().stream()
                .filter(k -> k.equalsIgnoreCase(key))
                .map(map::get)
                .findFirst()
                .orElse(null);
    }
}
