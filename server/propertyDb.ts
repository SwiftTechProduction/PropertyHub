import { Pool } from 'pg';
import type { PoolClient } from 'pg';

const PROPERTY_SCHEMA_LOCK_ID = 7324186251902;

export const pool = new Pool({
    connectionString: process.env.PROPERTY_DATABASE_URL,
    ssl: process.env.PROPERTY_DATABASE_SSL === 'false' ? undefined : { rejectUnauthorized: false }
});

export const initializePropertyDatabase = async () => {
    const databaseUrl = process.env.PROPERTY_DATABASE_URL || '';
    if (!databaseUrl || /xxxx|PROJECT_REF|YOUR_DB_PASSWORD|PASSWORD_KAMU/i.test(databaseUrl)) {
        throw new Error('PROPERTY_DATABASE_URL harus berisi connection string database PostgreSQL baru khusus PropertyHub.');
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        await client.query('SELECT pg_advisory_xact_lock($1)', [PROPERTY_SCHEMA_LOCK_ID]);
        await client.query(`
        CREATE TABLE IF NOT EXISTS users (
            id BIGSERIAL PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password TEXT,
            role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'tenant', 'admin')),
            is_verified BOOLEAN NOT NULL DEFAULT FALSE,
            is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
            profile_image TEXT NOT NULL DEFAULT '',
            pending_email TEXT,
            phone TEXT NOT NULL DEFAULT '',
            business_name TEXT NOT NULL DEFAULT '',
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        ALTER TABLE users ALTER COLUMN password DROP NOT NULL;
        ALTER TABLE users ADD COLUMN IF NOT EXISTS pending_email TEXT;
        ALTER TABLE users ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '';
        ALTER TABLE users ADD COLUMN IF NOT EXISTS business_name TEXT NOT NULL DEFAULT '';
        ALTER TABLE users ADD COLUMN IF NOT EXISTS facebook_id TEXT;
        ALTER TABLE users ADD COLUMN IF NOT EXISTS facebook_email TEXT;
        CREATE UNIQUE INDEX IF NOT EXISTS users_facebook_id_idx ON users(facebook_id) WHERE facebook_id IS NOT NULL;
        ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id TEXT;
        ALTER TABLE users ADD COLUMN IF NOT EXISTS google_email TEXT;
        CREATE UNIQUE INDEX IF NOT EXISTS users_google_id_idx ON users(google_id) WHERE google_id IS NOT NULL;

        CREATE TABLE IF NOT EXISTS otps (
            id BIGSERIAL PRIMARY KEY,
            email TEXT NOT NULL,
            otp TEXT NOT NULL,
            action TEXT NOT NULL CHECK (action IN ('account_verification', 'email_change')),
            expires_at TIMESTAMPTZ NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            UNIQUE (email, action)
        );

        DELETE FROM otps WHERE action='password_reset';
        ALTER TABLE otps DROP CONSTRAINT IF EXISTS otps_action_check;
        ALTER TABLE otps ADD CONSTRAINT otps_action_check CHECK (action IN ('account_verification','email_change'));

        CREATE TABLE IF NOT EXISTS password_reset_tokens (
            id BIGSERIAL PRIMARY KEY,
            user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            token_hash TEXT NOT NULL UNIQUE,
            expires_at TIMESTAMPTZ NOT NULL,
            used_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS property_categories (
            id BIGSERIAL PRIMARY KEY,
            tenant_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            name TEXT NOT NULL,
            slug TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            UNIQUE (tenant_id, slug)
        );

        CREATE TABLE IF NOT EXISTS properties (
            id BIGSERIAL PRIMARY KEY,
            tenant_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            category_id BIGINT REFERENCES property_categories(id) ON DELETE SET NULL,
            title TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            city TEXT NOT NULL,
            address TEXT NOT NULL,
            property_type TEXT NOT NULL DEFAULT 'Homestay',
            guest_capacity INTEGER NOT NULL CHECK (guest_capacity > 0),
            base_price NUMERIC(12, 2) NOT NULL CHECK (base_price >= 0),
            image TEXT NOT NULL DEFAULT '',
            amenities JSONB NOT NULL DEFAULT '[]'::jsonb,
            is_active BOOLEAN NOT NULL DEFAULT TRUE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        ALTER TABLE properties ADD COLUMN IF NOT EXISTS category_id BIGINT REFERENCES property_categories(id) ON DELETE SET NULL;
        ALTER TABLE properties ADD COLUMN IF NOT EXISTS images JSONB NOT NULL DEFAULT '[]'::jsonb;

        CREATE TABLE IF NOT EXISTS property_rooms (
            id BIGSERIAL PRIMARY KEY,
            property_id BIGINT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
            name TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            capacity INTEGER NOT NULL CHECK (capacity > 0),
            total_units INTEGER NOT NULL DEFAULT 1 CHECK (total_units > 0),
            base_price NUMERIC(12, 2) NOT NULL CHECK (base_price >= 0),
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        ALTER TABLE property_rooms ADD COLUMN IF NOT EXISTS images JSONB NOT NULL DEFAULT '[]'::jsonb;

        CREATE TABLE IF NOT EXISTS price_rules (
            id BIGSERIAL PRIMARY KEY,
            property_id BIGINT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
            room_id BIGINT REFERENCES property_rooms(id) ON DELETE CASCADE,
            starts_on DATE NOT NULL,
            ends_on DATE NOT NULL,
            adjustment_type TEXT NOT NULL CHECK (adjustment_type IN ('fixed', 'percent')),
            adjustment_value NUMERIC(12, 2) NOT NULL CHECK (adjustment_value >= 0),
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            CHECK (ends_on >= starts_on)
        );

        ALTER TABLE price_rules ADD COLUMN IF NOT EXISTS event_name TEXT NOT NULL DEFAULT '';

        CREATE TABLE IF NOT EXISTS room_availability (
            room_id BIGINT NOT NULL REFERENCES property_rooms(id) ON DELETE CASCADE,
            stay_date DATE NOT NULL,
            is_available BOOLEAN NOT NULL DEFAULT TRUE,
            PRIMARY KEY (room_id, stay_date)
        );

        ALTER TABLE room_availability ADD COLUMN IF NOT EXISTS status TEXT;
        ALTER TABLE room_availability ADD COLUMN IF NOT EXISTS manual_booked_units INTEGER NOT NULL DEFAULT 0;
        UPDATE room_availability SET manual_booked_units=1,is_available=TRUE
        WHERE status='booked' AND is_available=FALSE AND manual_booked_units=0;

        CREATE TABLE IF NOT EXISTS bookings (
            id BIGSERIAL PRIMARY KEY,
            property_id BIGINT NOT NULL REFERENCES properties(id),
            room_id BIGINT NOT NULL REFERENCES property_rooms(id),
            user_id BIGINT NOT NULL REFERENCES users(id),
            check_in DATE NOT NULL,
            check_out DATE NOT NULL,
            guests INTEGER NOT NULL CHECK (guests > 0),
            amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
            status TEXT NOT NULL DEFAULT 'waiting_for_payment'
                CHECK (status IN ('waiting_for_payment', 'waiting_for_confirmation', 'confirmed', 'completed', 'rejected', 'cancelled', 'expired')),
            payment_proof TEXT NOT NULL DEFAULT '',
            proof_deadline TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '1 hour'),
            payment_deadline TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '2 hours'),
            confirmation_email_sent_at TIMESTAMPTZ,
            reminder_email_sent_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            CHECK (check_out > check_in)
        );

        ALTER TABLE bookings ADD COLUMN IF NOT EXISTS proof_deadline TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '1 hour');
        ALTER TABLE bookings ADD COLUMN IF NOT EXISTS payment_deadline TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '2 hours');
        ALTER TABLE bookings ADD COLUMN IF NOT EXISTS confirmation_email_sent_at TIMESTAMPTZ;
        ALTER TABLE bookings ADD COLUMN IF NOT EXISTS reminder_email_sent_at TIMESTAMPTZ;
        ALTER TABLE bookings ADD COLUMN IF NOT EXISTS gateway_order_id TEXT;
        ALTER TABLE bookings ADD COLUMN IF NOT EXISTS gateway_redirect_url TEXT;
        ALTER TABLE bookings ADD COLUMN IF NOT EXISTS gateway_provider TEXT;
        ALTER TABLE bookings ADD COLUMN IF NOT EXISTS gateway_session_id TEXT;
        ALTER TABLE bookings ADD COLUMN IF NOT EXISTS gateway_creation_attempted BOOLEAN NOT NULL DEFAULT FALSE;
        ALTER TABLE bookings ADD COLUMN IF NOT EXISTS gateway_amount NUMERIC(14,2);
        ALTER TABLE bookings ADD COLUMN IF NOT EXISTS gateway_currency TEXT;
        ALTER TABLE bookings ADD COLUMN IF NOT EXISTS gateway_exchange_rate NUMERIC(20,8);
        ALTER TABLE bookings ADD COLUMN IF NOT EXISTS gateway_rate_date DATE;
        ALTER TABLE bookings ADD COLUMN IF NOT EXISTS gateway_quote_expires_at TIMESTAMPTZ;
        ALTER TABLE bookings ADD COLUMN IF NOT EXISTS gateway_quote_id TEXT;
        UPDATE bookings SET gateway_provider='midtrans' WHERE gateway_order_id IS NOT NULL AND gateway_provider IS NULL;
        CREATE UNIQUE INDEX IF NOT EXISTS bookings_gateway_order_idx ON bookings(gateway_order_id) WHERE gateway_order_id IS NOT NULL;
        CREATE UNIQUE INDEX IF NOT EXISTS bookings_gateway_session_idx ON bookings(gateway_session_id) WHERE gateway_session_id IS NOT NULL;
        ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_status_check;
        ALTER TABLE bookings ADD CONSTRAINT bookings_status_check
            CHECK (status IN ('waiting_for_payment', 'waiting_for_confirmation', 'confirmed', 'completed', 'rejected', 'cancelled', 'expired'));

        CREATE TABLE IF NOT EXISTS notifications (
            id BIGSERIAL PRIMARY KEY,
            user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            booking_id BIGINT REFERENCES bookings(id) ON DELETE CASCADE,
            message TEXT NOT NULL,
            read_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS booking_email_queue (
            id BIGSERIAL PRIMARY KEY,
            booking_id BIGINT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
            event TEXT NOT NULL,
            payment_deadline TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            claimed_at TIMESTAMPTZ,
            sent_at TIMESTAMPTZ,
            attempts INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS property_reviews (
            id BIGSERIAL PRIMARY KEY,
            property_id BIGINT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
            user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            booking_id BIGINT NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
            rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
            comment TEXT NOT NULL DEFAULT '',
            tenant_reply TEXT NOT NULL DEFAULT '',
            replied_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        ALTER TABLE property_reviews ADD COLUMN IF NOT EXISTS tenant_reply TEXT NOT NULL DEFAULT '';
        ALTER TABLE property_reviews ADD COLUMN IF NOT EXISTS replied_at TIMESTAMPTZ;

        CREATE INDEX IF NOT EXISTS properties_city_idx ON properties(city);
        CREATE INDEX IF NOT EXISTS properties_tenant_idx ON properties(tenant_id);
        CREATE INDEX IF NOT EXISTS properties_category_idx ON properties(category_id);
        CREATE INDEX IF NOT EXISTS property_rooms_property_idx ON property_rooms(property_id);
        CREATE INDEX IF NOT EXISTS price_rules_dates_idx ON price_rules(property_id, starts_on, ends_on);
        CREATE INDEX IF NOT EXISTS bookings_dates_idx ON bookings(room_id, check_in, check_out);
        CREATE INDEX IF NOT EXISTS bookings_user_idx ON bookings(user_id, created_at DESC);
        CREATE INDEX IF NOT EXISTS password_reset_tokens_user_idx ON password_reset_tokens(user_id, expires_at);
        CREATE INDEX IF NOT EXISTS room_availability_date_idx ON room_availability(stay_date, is_available);
        `);
        await client.query('COMMIT');
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
};

export const withPropertyTransaction = async <T,>(callback: (client: PoolClient) => Promise<T>): Promise<T> => {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const result = await callback(client);
        await client.query('COMMIT');
        return result;
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
};
