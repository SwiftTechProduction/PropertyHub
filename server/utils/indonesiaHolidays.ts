export const indonesiaToday = () => {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).formatToParts(new Date());
    const value = (type: string) => parts.find((part) => part.type === type)?.value;
    return `${value('year')}-${value('month')}-${value('day')}`;
};

export const nightlyPriceSql = (base: string, rule: string, date: string) => `ROUND((CASE
    WHEN ${rule}.adjustment_type='fixed' THEN ${rule}.adjustment_value
    WHEN ${rule}.adjustment_type='percent' THEN ${base} * (1 + ${rule}.adjustment_value / 100)
    ELSE ${base} END)::numeric, 0)`;
