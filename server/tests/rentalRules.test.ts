import assert from 'node:assert/strict';
import test from 'node:test';
import { resolvePublicRegistrationRole } from '../utils/authRules';
import { adjustedNightlyPrice, isValidImageDataUrl, isValidIsoDate, isValidStayRange } from '../utils/rentalRules';
import { nightlyPriceSql } from '../utils/indonesiaHolidays';

test('validates calendar dates and stay ranges strictly', () => {
    assert.equal(isValidIsoDate('2028-02-29'), true);
    assert.equal(isValidIsoDate('2027-02-29'), false);
    assert.equal(isValidIsoDate('2027-13-01'), false);
    assert.equal(isValidStayRange('2027-04-01', '2027-04-04'), true);
    assert.equal(isValidStayRange('2027-04-04', '2027-04-04'), false);
});

test('calculates nominal and percentage seasonal nightly rates', () => {
    assert.equal(adjustedNightlyPrice(500000), 500000);
    assert.equal(adjustedNightlyPrice(500000, 'fixed', 750000), 750000);
    assert.equal(adjustedNightlyPrice(500000, 'percent', 20), 600000);
});

test('validates supported image MIME types and size', () => {
    assert.equal(isValidImageDataUrl('data:image/jpeg;base64,SGVsbG8=', ['image/jpeg', 'image/png'], 10), true);
    assert.equal(isValidImageDataUrl('data:image/gif;base64,SGVsbG8=', ['image/jpeg', 'image/png'], 10), false);
    const oversized = `data:image/png;base64,${Buffer.alloc(11).toString('base64')}`;
    assert.equal(isValidImageDataUrl(oversized, ['image/png'], 10), false);
});

test('public registration accepts only renter and tenant roles', () => {
    assert.equal(resolvePublicRegistrationRole(undefined), 'user');
    assert.equal(resolvePublicRegistrationRole('user'), 'user');
    assert.equal(resolvePublicRegistrationRole('tenant'), 'tenant');
    assert.equal(resolvePublicRegistrationRole('customer'), 'invalid');
    assert.equal(resolvePublicRegistrationRole('admin'), 'invalid');
});

test('calendar pricing only applies tenant-configured adjustments', () => {
    const sql = nightlyPriceSql('r.base_price', 'rule', 'dates.stay_date');
    assert.match(sql, /adjustment_type='fixed'/);
    assert.match(sql, /adjustment_type='percent'/);
    assert.doesNotMatch(sql, /1\.25|1\.10|ISODOW/);
});
