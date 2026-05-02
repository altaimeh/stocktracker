package com.stocktracker.service;

import com.stocktracker.dto.AuthDtos.*;
import com.stocktracker.model.User;
import com.stocktracker.repository.UserRepository;
import com.stocktracker.security.JwtUtil;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final AuthenticationManager authenticationManager;
    private final EmailService emailService;

    @Value("${app.activation-token-expiry-hours:24}")
    private int activationTokenExpiryHours;

    @Value("${app.frontend-url:http://localhost:3000}")
    private String frontendUrl;

    /**
     * When email is NOT configured, we auto-activate the account so the user
     * can log in immediately. The activation link is still returned in the
     * response message for transparency.
     */
    @Transactional
    public RegisterResponse register(RegisterRequest request) {
        if (userRepository.existsByEmail(request.getEmail().toLowerCase())) {
            throw new IllegalArgumentException("Email is already registered");
        }

        boolean emailConfigured = emailService.isEmailConfigured();
        String activationToken = UUID.randomUUID().toString();

        User user = User.builder()
                .email(request.getEmail().toLowerCase())
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .firstName(request.getFirstName())
                .lastName(request.getLastName())
                // Auto-activate when email is not configured (dev mode)
                .isActive(!emailConfigured)
                .activationToken(emailConfigured ? activationToken : null)
                .activationTokenExpiry(emailConfigured
                        ? LocalDateTime.now().plusHours(activationTokenExpiryHours)
                        : null)
                .build();

        userRepository.save(user);

        if (emailConfigured) {
            emailService.sendActivationEmail(user.getEmail(), user.getFirstName(), activationToken);
            log.info("User registered (email verification required): {}", user.getEmail());
            return new RegisterResponse(
                "Registration successful! Check your email to activate your account.",
                true,
                false,
                null
            );
        } else {
            // Dev mode — account is already active, return the activation URL anyway
            String activationUrl = frontendUrl + "/activate?token=" + activationToken;
            log.warn("User registered in DEV MODE (auto-activated, no email sent): {}", user.getEmail());
            return new RegisterResponse(
                "Account created and automatically activated (email not configured). You can log in now.",
                true,
                true,
                activationUrl
            );
        }
    }

    @Transactional
    public AuthResponse login(LoginRequest request) {
        try {
            authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(
                    request.getEmail().toLowerCase(),
                    request.getPassword()
                )
            );
        } catch (DisabledException e) {
            throw new IllegalStateException(
                "Account not activated. Please check your email or use the resend option.");
        } catch (BadCredentialsException e) {
            throw new BadCredentialsException("Invalid email or password");
        }

        User user = userRepository.findByEmail(request.getEmail().toLowerCase())
                .orElseThrow(() -> new IllegalStateException("User not found"));

        String token = jwtUtil.generateToken(user.getId(), user.getEmail());
        log.info("User logged in: {}", user.getEmail());
        return new AuthResponse(token, user.getEmail(), user.getFirstName(), user.getLastName(), user.getId());
    }

    @Transactional
    public MessageResponse activateAccount(String token) {
        User user = userRepository.findByActivationToken(token)
                .orElseThrow(() -> new IllegalArgumentException("Invalid or expired activation token"));

        if (user.getIsActive()) {
            return new MessageResponse("Account is already activated.", true);
        }

        if (user.getActivationTokenExpiry() != null
                && LocalDateTime.now().isAfter(user.getActivationTokenExpiry())) {
            throw new IllegalStateException("Activation link has expired. Please request a new one.");
        }

        user.setIsActive(true);
        user.setActivationToken(null);
        user.setActivationTokenExpiry(null);
        userRepository.save(user);

        emailService.sendWelcomeEmail(user.getEmail(), user.getFirstName());
        log.info("Account activated: {}", user.getEmail());
        return new MessageResponse("Account activated! You can now log in.", true);
    }

    @Transactional
    public MessageResponse resendActivation(String email) {
        User user = userRepository.findByEmail(email.toLowerCase())
                .orElseThrow(() -> new IllegalArgumentException("Email not found"));

        if (user.getIsActive()) {
            return new MessageResponse("Account is already active. You can log in.", true);
        }

        if (!emailService.isEmailConfigured()) {
            // In dev mode, just activate the account directly
            user.setIsActive(true);
            user.setActivationToken(null);
            user.setActivationTokenExpiry(null);
            userRepository.save(user);
            log.warn("DEV MODE: Account manually activated for {}", email);
            return new MessageResponse(
                "Email not configured. Account has been automatically activated. You can log in now.",
                true);
        }

        String newToken = UUID.randomUUID().toString();
        user.setActivationToken(newToken);
        user.setActivationTokenExpiry(LocalDateTime.now().plusHours(activationTokenExpiryHours));
        userRepository.save(user);
        emailService.sendActivationEmail(user.getEmail(), user.getFirstName(), newToken);
        return new MessageResponse("Activation email resent. Please check your inbox.", true);
    }
}
