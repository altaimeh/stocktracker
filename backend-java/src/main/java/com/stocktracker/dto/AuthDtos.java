package com.stocktracker.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.UUID;

public class AuthDtos {

    @Data
    public static class RegisterRequest {
        @NotBlank @Email
        private String email;

        @NotBlank @Size(min = 8, max = 100)
        private String password;

        @NotBlank @Size(max = 100)
        private String firstName;

        @NotBlank @Size(max = 100)
        private String lastName;
    }

    @Data
    public static class LoginRequest {
        @NotBlank @Email
        private String email;

        @NotBlank
        private String password;
    }

    @Data
    public static class AuthResponse {
        private String token;
        private String email;
        private String firstName;
        private String lastName;
        private UUID userId;

        public AuthResponse(String token, String email, String firstName, String lastName, UUID userId) {
            this.token = token;
            this.email = email;
            this.firstName = firstName;
            this.lastName = lastName;
            this.userId = userId;
        }
    }

    @Data
    public static class RegisterResponse {
        private String message;
        private boolean success;
        /** true when SMTP is not configured and the account was activated immediately */
        private boolean autoActivated;
        /** activation URL shown to dev when email is not configured */
        private String activationUrl;

        public RegisterResponse(String message, boolean success, boolean autoActivated, String activationUrl) {
            this.message = message;
            this.success = success;
            this.autoActivated = autoActivated;
            this.activationUrl = activationUrl;
        }
    }

    @Data
    public static class MessageResponse {
        private String message;
        private boolean success;

        public MessageResponse(String message, boolean success) {
            this.message = message;
            this.success = success;
        }
    }
}
