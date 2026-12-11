"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireAdminAuth = requireAdminAuth;
exports.requireRole = requireRole;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_1 = require("../config/env");
const AdminUser_1 = require("../models/AdminUser");
const errors_1 = require("../utils/errors");
async function requireAdminAuth(req, _res, next) {
    try {
        let token = '';
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            token = authHeader.slice(7).trim();
        }
        else if (req.cookies && typeof req.cookies.admin_token === 'string') {
            token = req.cookies.admin_token;
        }
        if (!token) {
            throw new errors_1.AppError(401, 'Authentication required', 'UNAUTHORIZED');
        }
        const decoded = jsonwebtoken_1.default.verify(token, env_1.env.JWT_SECRET);
        const admin = await AdminUser_1.AdminUser.findById(decoded.sub).select('name email role isActive');
        if (!admin || !admin.isActive) {
            throw new errors_1.AppError(401, 'Admin account is inactive or no longer exists', 'UNAUTHORIZED');
        }
        req.admin = {
            id: String(admin._id),
            email: admin.email,
            name: admin.name,
            role: admin.role,
        };
        next();
    }
    catch (err) {
        next(err);
    }
}
function requireRole(allowedRoles) {
    return (req, _res, next) => {
        if (!req.admin) {
            next(new errors_1.AppError(401, 'Authentication required', 'UNAUTHORIZED'));
            return;
        }
        if (!allowedRoles.includes(req.admin.role)) {
            next(new errors_1.AppError(403, 'You do not have permission to perform this action', 'FORBIDDEN'));
            return;
        }
        next();
    };
}
