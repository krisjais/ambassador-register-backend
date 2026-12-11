"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const express_1 = require("express");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_1 = require("../config/env");
const auth_1 = require("../middleware/auth");
const rateLimiters_1 = require("../middleware/rateLimiters");
const AdminUser_1 = require("../models/AdminUser");
const auditService_1 = require("../services/auditService");
const errors_1 = require("../utils/errors");
const schemas_1 = require("../validators/schemas");
const router = (0, express_1.Router)();
router.post('/login', rateLimiters_1.authLoginLimiter, async (req, res, next) => {
    try {
        const { email, password } = schemas_1.adminLoginSchema.parse(req.body);
        const admin = await AdminUser_1.AdminUser.findOne({ email: email.toLowerCase() });
        if (!admin || !admin.isActive) {
            throw new errors_1.AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
        }
        const passwordMatches = await bcryptjs_1.default.compare(password, admin.passwordHash);
        if (!passwordMatches) {
            throw new errors_1.AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
        }
        admin.lastLoginAt = new Date();
        await admin.save();
        const signOptions = {
            expiresIn: env_1.env.JWT_EXPIRES_IN,
        };
        const token = jsonwebtoken_1.default.sign({
            sub: String(admin._id),
            email: admin.email,
            role: admin.role,
        }, env_1.env.JWT_SECRET, signOptions);
        res.cookie('admin_token', token, {
            httpOnly: true,
            sameSite: 'lax',
            secure: env_1.env.NODE_ENV === 'production',
            maxAge: 8 * 60 * 60 * 1000,
        });
        await (0, auditService_1.recordAuditLog)({
            req,
            actorId: admin._id,
            actorEmail: admin.email,
            actorRole: admin.role,
            action: 'ADMIN_LOGIN',
            targetType: 'AdminUser',
            targetId: String(admin._id),
        });
        res.json({
            success: true,
            data: {
                token,
                admin: {
                    id: String(admin._id),
                    name: admin.name,
                    email: admin.email,
                    role: admin.role,
                },
            },
        });
    }
    catch (err) {
        next(err);
    }
});
router.post('/logout', auth_1.requireAdminAuth, async (req, res) => {
    if (req.admin) {
        await (0, auditService_1.recordAuditLog)({
            req,
            actorId: req.admin.id,
            actorEmail: req.admin.email,
            actorRole: req.admin.role,
            action: 'ADMIN_LOGOUT',
            targetType: 'AdminUser',
            targetId: req.admin.id,
        });
    }
    res.clearCookie('admin_token', {
        httpOnly: true,
        sameSite: 'lax',
        secure: env_1.env.NODE_ENV === 'production',
    });
    res.json({ success: true, data: { loggedOut: true } });
});
router.get('/me', auth_1.requireAdminAuth, (req, res) => {
    res.json({
        success: true,
        data: {
            admin: req.admin,
        },
    });
});
exports.default = router;
