"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAdminSeedConfig = getAdminSeedConfig;
function getAdminSeedConfig(environment) {
    const phone = environment.ADMIN_PHONE;
    if (!phone || !/^\+2519\d{8}$/.test(phone)) {
        throw new Error("Set ADMIN_PHONE to your own +2519XXXXXXXX number before seeding");
    }
    const password = environment.ADMIN_PASSWORD;
    if (!password ||
        password.length < 12 ||
        /(replace[-_ ]?with|change[-_ ]?me)/i.test(password)) {
        throw new Error("Set ADMIN_PASSWORD to a non-placeholder value of at least 12 characters");
    }
    return { phone, password };
}
