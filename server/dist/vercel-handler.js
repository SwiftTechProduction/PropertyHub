"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const app_1 = __importDefault(require("./app"));
const propertyDb_1 = require("./propertyDb");
const allowedOrigins = new Set([
    'http://localhost:5173',
    'http://localhost:3000',
    ...(process.env.CLIENT_ORIGIN || '')
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
]);
let initialization;
const getErrorCode = (error) => {
    if (error &&
        typeof error === 'object' &&
        'code' in error &&
        typeof error.code === 'string' &&
        /^[A-Z0-9_]{1,32}$/.test(error.code)) {
        return error.code;
    }
    return undefined;
};
const initialize = () => {
    const missingVariables = [];
    if (!process.env.JWT_SECRET?.trim()) {
        missingVariables.push('JWT_SECRET');
    }
    if (!process.env.PROPERTY_DATABASE_URL?.trim()) {
        missingVariables.push('PROPERTY_DATABASE_URL');
    }
    if (missingVariables.length > 0) {
        throw new Error(`Missing required environment variables: ${missingVariables.join(', ')}`);
    }
    if (!initialization) {
        initialization = (0, propertyDb_1.initializePropertyDatabase)()
            .then(() => undefined)
            .catch((error) => {
            initialization = undefined;
            throw error;
        });
    }
    return initialization;
};
const setCorsHeaders = (req, res) => {
    const origin = req.headers.origin;
    res.setHeader('Vary', 'Origin');
    if (origin && allowedOrigins.has(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Access-Control-Allow-Credentials', 'true');
    }
};
exports.default = async (req, res) => {
    setCorsHeaders(req, res);
    if (req.method === 'OPTIONS') {
        res.setHeader('Access-Control-Allow-Methods', 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Authorization,Content-Type');
        res.setHeader('Access-Control-Max-Age', '86400');
        res.statusCode = 204;
        res.end();
        return;
    }
    try {
        await initialize();
    }
    catch (error) {
        const errorCode = getErrorCode(error);
        const detail = error instanceof Error ? error.message : 'Unknown startup error';
        console.error('Serverless API initialization failed:', {
            errorCode,
            errorMessage: detail
        });
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({
            message: detail.startsWith('Missing required environment variables:')
                ? `${detail}. Set them in the Vercel backend project, then redeploy.`
                : `Server initialization failed${errorCode ? ` (error code: ${errorCode})` : ''}. Check PROPERTY_DATABASE_URL, database access, and JWT_SECRET in the Vercel backend project.`,
            ...(errorCode ? { errorCode } : {}),
        }));
        return;
    }
    (0, app_1.default)(req, res);
};
