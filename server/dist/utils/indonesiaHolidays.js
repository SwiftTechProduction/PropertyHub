"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.nightlyPriceSql = exports.indonesiaToday = void 0;
const indonesiaToday = () => {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).formatToParts(new Date());
    const value = (type) => parts.find((part) => part.type === type)?.value;
    return `${value('year')}-${value('month')}-${value('day')}`;
};
exports.indonesiaToday = indonesiaToday;
const nightlyPriceSql = (base, rule, date) => `ROUND((CASE
    WHEN ${rule}.adjustment_type='fixed' THEN ${rule}.adjustment_value
    WHEN ${rule}.adjustment_type='percent' THEN ${base} * (1 + ${rule}.adjustment_value / 100)
    ELSE ${base} END)::numeric, 0)`;
exports.nightlyPriceSql = nightlyPriceSql;
