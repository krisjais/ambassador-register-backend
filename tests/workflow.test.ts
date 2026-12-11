import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/campus_ambassador_portal_test';
process.env.PUBLIC_APP_URL = 'https://ambassadors.meridiansummit.org';
process.env.JWT_SECRET = 'test_jwt_secret_key_for_vitest_suite_32chars';

import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { Application } from '../src/models/Application';
import { AuditLog } from '../src/models/AuditLog';
import { DEFAULT_REGISTRATION_FIELDS, EventConfig } from '../src/models/EventConfig';
import { ensureDefaultSeedData } from '../src/services/seedService';

const app = createApp();

describe('Campus Ambassador Portal — Full Workflow & Security Tests', () => {
  beforeAll(async () => {
    await mongoose.connect(process.env.MONGODB_URI!);
    await mongoose.connection.dropDatabase();
    await ensureDefaultSeedData();
  });

  beforeEach(async () => {
    await Application.deleteMany({});
    await AuditLog.deleteMany({});
    await EventConfig.updateOne(
      { configKey: 'primary' },
      {
        $set: {
          isRegistrationOpen: true,
          registrationDeadline: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
          registrationFields: DEFAULT_REGISTRATION_FIELDS,
        },
      }
    );
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it('completes full workflow: QR -> Register -> Admin View & Search -> Export', async () => {
    // 1. Public config check (no PII)
    const configRes = await request(app).get('/api/public/config').expect(200);
    expect(configRes.body.data.canAcceptRegistrations).toBe(true);
    expect(configRes.body.data.publicAppUrl).toBe(env.publicAppUrl);
    expect(configRes.body.data.publicAppUrl).not.toContain('localhost');

    // 2. Admin login (super_admin)
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'admin@meridiansummit.org',
        password: 'MeridianAdmin!2026',
      })
      .expect(200);
    const adminToken = loginRes.body.data.token as string;
    expect(adminToken).toBeTruthy();

    // 3. QR Preview & Downloads (PNG + SVG) using production URL (never localhost)
    const qrPreviewRes = await request(app)
      .get('/api/admin/qr/preview?campaign=engineering_quad&medium=banner')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(qrPreviewRes.body.data.targetUrl).toBe(
      `${env.publicAppUrl}/?source=qr&utm_source=qr&utm_medium=banner&utm_campaign=engineering_quad`
    );
    expect(qrPreviewRes.body.data.targetUrl).not.toContain('localhost');
    expect(qrPreviewRes.body.data.svg).toContain('<svg');

    const pngRes = await request(app)
      .get('/api/admin/qr/download?format=png&campaign=engineering_quad&width=1024')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(pngRes.headers['content-type']).toContain('image/png');
    expect(Buffer.isBuffer(pngRes.body)).toBe(true);
    expect(pngRes.body.length).toBeGreaterThan(1000);

    const svgRes = await request(app)
      .get('/api/admin/qr/download?format=svg&campaign=engineering_quad')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(svgRes.headers['content-type']).toContain('image/svg+xml');

    // 4. Student A scans QR and registers
    const regARes = await request(app)
      .post('/api/registrations')
      .send({
        fullName: 'Riya Kulkarni',
        email: 'riya.kulkarni@iitb.ac.in',
        phone: '+91 98201 44510',
        city: 'Mumbai',
        collegeName: 'IIT Bombay',
        courseDegree: 'B.Tech Computer Science',
        yearOfStudy: 'Third Year',
        linkedinUrl: 'https://www.linkedin.com/in/riya-kulkarni',
        approachedBy: 'Rohan Sharma',
        agreedToTerms: true,
        consentedToDataProcessing: true,
        source: 'qr',
        utmSource: 'qr',
        utmMedium: 'banner',
        utmCampaign: 'engineering_quad',
      })
      .expect(201);

    expect(regARes.body.data.applicationId).toMatch(/^APP-\d{4}-[A-Z0-9]{6}$/);
    expect(regARes.body.data.fullName).toBe('Riya Kulkarni');
    expect(regARes.body.data.status).toBe('Registered');
    expect(regARes.body.data.confirmationEmailSent).toBe(false);
    expect(regARes.body.data.notice.toLowerCase()).toContain('recorded');

    // 5. Admin views stats & applications directly without approval step
    const appsSearchRes = await request(app)
      .get('/api/admin/applications?q=Rohan')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(appsSearchRes.body.data.items).toHaveLength(1);
    expect(appsSearchRes.body.data.items[0].approachedBy).toBe('Rohan Sharma');

    const statsBefore = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(statsBefore.body.data).toMatchObject({
      totalApplications: 1,
      participatingColleges: 1,
      qrRegistrations: 1,
      directRegistrations: 0,
    });

    // 6. Approve/reject endpoints are no longer active
    await request(app)
      .post(`/api/admin/applications/${regARes.body.data.applicationId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);

    // 7. Student B registers directly and appears immediately in admin panel
    const regBRes = await request(app)
      .post('/api/registrations')
      .send({
        fullName: 'Arjun Nair',
        email: 'arjun.nair@nitk.edu.in',
        phone: '9845098450',
        city: 'Surathkal',
        collegeName: 'NIT Karnataka',
        courseDegree: 'B.Tech Electronics',
        yearOfStudy: 'Second Year',
        agreedToTerms: true,
        consentedToDataProcessing: true,
      })
      .expect(201);

    expect(regBRes.body.data.status).toBe('Registered');

    // 8. CSV and XLSX exports work and omit forbidden fields & status columns
    const csvRes = await request(app)
      .get('/api/admin/export?format=csv')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(csvRes.text).toContain('Riya Kulkarni');
    expect(csvRes.text).toContain('Arjun Nair');
    expect(csvRes.text).toContain('Approached By');
    expect(csvRes.text).toContain('Rohan Sharma');
    expect(csvRes.text).not.toContain('Previous Ambassador Experience');
    expect(csvRes.text).not.toContain('How did you hear');

    const xlsxRes = await request(app)
      .get('/api/admin/export?format=xlsx')
      .set('Authorization', `Bearer ${adminToken}`)
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => callback(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect(xlsxRes.headers['content-type']).toContain('spreadsheetml.sheet');
    expect(Buffer.isBuffer(xlsxRes.body)).toBe(true);
    expect(xlsxRes.body.length).toBeGreaterThan(2000);
  });

  it('prevents duplicate email and duplicate phone applications', async () => {
    await request(app)
      .post('/api/registrations')
      .send({
        fullName: 'Meera Iyer',
        email: 'meera@bits-pilani.ac.in',
        phone: '+91 98111 22334',
        city: 'Pilani',
        collegeName: 'BITS Pilani',
        courseDegree: 'M.Sc Economics',
        yearOfStudy: 'Fourth Year',
        agreedToTerms: true,
        consentedToDataProcessing: true,
      })
      .expect(201);

    // Duplicate email (case-insensitive)
    const dupEmailRes = await request(app)
      .post('/api/registrations')
      .send({
        fullName: 'Meera Duplicate',
        email: 'MEERA@bits-pilani.ac.in',
        phone: '9999988888',
        city: 'Pilani',
        collegeName: 'BITS Pilani',
        courseDegree: 'M.Sc Economics',
        yearOfStudy: 'Fourth Year',
        agreedToTerms: true,
        consentedToDataProcessing: true,
      })
      .expect(409);
    expect(dupEmailRes.body.error.code).toBe('DUPLICATE_APPLICATION');

    // Duplicate phone (different formatting)
    const dupPhoneRes = await request(app)
      .post('/api/registrations')
      .send({
        fullName: 'Meera Phone Dup',
        email: 'other.meera@bits-pilani.ac.in',
        phone: '919811122334',
        city: 'Pilani',
        collegeName: 'BITS Pilani',
        courseDegree: 'M.Sc Economics',
        yearOfStudy: 'Fourth Year',
        agreedToTerms: true,
        consentedToDataProcessing: true,
      })
      .expect(409);
    expect(dupPhoneRes.body.error.code).toBe('DUPLICATE_APPLICATION');
  });

  it('rejects invalid inputs, forbidden survey fields, and honeypot bot submissions', async () => {
    // Forbidden field rejected
    const forbiddenRes = await request(app)
      .post('/api/registrations')
      .send({
        fullName: 'Test Student',
        email: 'test1@college.edu',
        phone: '9876543210',
        city: 'Pune',
        collegeName: 'COEP Pune',
        courseDegree: 'B.Tech Mechanical',
        yearOfStudy: 'First Year',
        agreedToTerms: true,
        consentedToDataProcessing: true,
        previousAmbassadorExperience: 'Yes',
      })
      .expect(400);
    expect(forbiddenRes.body.error.code).toBe('FORBIDDEN_FIELD');

    // Invalid year option & missing consent
    const invalidRes = await request(app)
      .post('/api/registrations')
      .send({
        fullName: 'Test Student',
        email: 'not-an-email',
        phone: '123',
        city: 'Pune',
        collegeName: 'COEP Pune',
        courseDegree: 'B.Tech Mechanical',
        yearOfStudy: 'Alumni',
        agreedToTerms: false,
        consentedToDataProcessing: true,
      })
      .expect(400);
    expect(invalidRes.body.error.code).toBe('VALIDATION_ERROR');

    // Filled honeypot field rejected
    const botRes = await request(app)
      .post('/api/registrations')
      .send({
        fullName: 'Test Student',
        email: 'bot@college.edu',
        phone: '9876543210',
        city: 'Pune',
        collegeName: 'COEP Pune',
        courseDegree: 'B.Tech Mechanical',
        yearOfStudy: 'First Year',
        agreedToTerms: true,
        consentedToDataProcessing: true,
        website: 'https://spam.example',
      })
      .expect(400);
    expect(botRes.body.error.code).toBe('BOT_DETECTED');

    // Valid submission succeeds without captcha
    await request(app)
      .post('/api/registrations')
      .send({
        fullName: 'Test Student',
        email: 'valid@college.edu',
        phone: '9876543210',
        city: 'Pune',
        collegeName: 'COEP Pune',
        courseDegree: 'B.Tech Mechanical',
        yearOfStudy: 'First Year',
        agreedToTerms: true,
        consentedToDataProcessing: true,
      })
      .expect(201);
  });

  it('enforces unauthorized access (401) and RBAC (403 for reviewer on super_admin routes)', async () => {
    // Unauthenticated access blocked
    await request(app).get('/api/admin/applications').expect(401);
    await request(app).get('/api/admin/stats').expect(401);
    await request(app).get('/api/admin/export').expect(401);

    // Reviewer login
    const reviewerLogin = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'reviewer@meridiansummit.org',
        password: 'MeridianReview!2026',
      })
      .expect(200);
    const reviewerToken = reviewerLogin.body.data.token as string;

    // Reviewer can view stats & applications
    await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${reviewerToken}`)
      .expect(200);

    // Reviewer CANNOT update event config or read audit logs
    await request(app)
      .put('/api/admin/config')
      .set('Authorization', `Bearer ${reviewerToken}`)
      .send({ isRegistrationOpen: false })
      .expect(403);

    await request(app)
      .get('/api/admin/audit-logs')
      .set('Authorization', `Bearer ${reviewerToken}`)
      .expect(403);
  });

  it('blocks registrations when registrations are closed or deadline has passed', async () => {
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'admin@meridiansummit.org',
        password: 'MeridianAdmin!2026',
      })
      .expect(200);
    const adminToken = loginRes.body.data.token as string;

    await request(app)
      .put('/api/admin/config')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isRegistrationOpen: false })
      .expect(200);

    const closedRes = await request(app)
      .post('/api/registrations')
      .send({
        fullName: 'Late Applicant',
        email: 'late@college.edu',
        phone: '9876500001',
        city: 'Delhi',
        collegeName: 'DTU Delhi',
        courseDegree: 'B.Tech IT',
        yearOfStudy: 'Postgraduate',
        agreedToTerms: true,
        consentedToDataProcessing: true,
      })
      .expect(403);
    expect(closedRes.body.error.code).toBe('REGISTRATIONS_CLOSED');
  });

  it('allows super_admin to add custom fields and toggle field required/optional rules', async () => {
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'admin@meridiansummit.org',
        password: 'MeridianAdmin!2026',
      })
      .expect(200);
    const adminToken = loginRes.body.data.token as string;

    const updatedFields = [
      ...DEFAULT_REGISTRATION_FIELDS.map((field) =>
        field.key === 'city' ? { ...field, required: false } : field
      ),
      {
        key: 'tshirt_size',
        label: 'T-Shirt Size',
        type: 'select',
        placeholder: 'Select size',
        required: true,
        enabled: true,
        isBuiltIn: false,
        options: ['S', 'M', 'L'],
      },
    ];

    await request(app)
      .put('/api/admin/config')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ registrationFields: updatedFields })
      .expect(200);

    // Missing required custom field fails validation
    const missingCustomRes = await request(app)
      .post('/api/registrations')
      .send({
        fullName: 'Priya Nair',
        email: 'priya@college.edu',
        phone: '9876511122',
        collegeName: 'NIT Calicut',
        courseDegree: 'B.Tech CS',
        yearOfStudy: 'Second Year',
        agreedToTerms: true,
        consentedToDataProcessing: true,
      })
      .expect(400);
    expect(missingCustomRes.body.error.details.tshirt_size).toBeTruthy();

    // Valid submission without optional city & with required custom field succeeds
    const validRes = await request(app)
      .post('/api/registrations')
      .send({
        fullName: 'Priya Nair',
        email: 'priya@college.edu',
        phone: '9876511122',
        collegeName: 'NIT Calicut',
        courseDegree: 'B.Tech CS',
        yearOfStudy: 'Second Year',
        customFields: { tshirt_size: 'M' },
        agreedToTerms: true,
        consentedToDataProcessing: true,
      })
      .expect(201);

    expect(validRes.body.data.applicationId).toMatch(/^APP-/);

    const csvRes = await request(app)
      .get('/api/admin/export?format=csv')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(csvRes.text).toContain('T-Shirt Size');
    expect(csvRes.text).toContain('Priya Nair');
  });

  it('allows super_admin to delete registrations while blocking reviewer role', async () => {
    const regRes = await request(app)
      .post('/api/registrations')
      .send({
        fullName: 'Karan Verma',
        email: 'karan@college.edu',
        phone: '9822012345',
        city: 'Pune',
        collegeName: 'COEP Pune',
        courseDegree: 'B.Tech',
        yearOfStudy: 'Third Year',
        agreedToTerms: true,
        consentedToDataProcessing: true,
      })
      .expect(201);

    const applicationId = regRes.body.data.applicationId as string;

    const reviewerLogin = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'reviewer@meridiansummit.org',
        password: 'MeridianReview!2026',
      })
      .expect(200);
    const reviewerToken = reviewerLogin.body.data.token as string;

    await request(app)
      .delete(`/api/admin/applications/${applicationId}`)
      .set('Authorization', `Bearer ${reviewerToken}`)
      .expect(403);

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'admin@meridiansummit.org',
        password: 'MeridianAdmin!2026',
      })
      .expect(200);
    const adminToken = adminLogin.body.data.token as string;

    const delRes = await request(app)
      .delete(`/api/admin/applications/${applicationId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(delRes.body.data.deletedId).toBe(applicationId);

    const afterDeleteRes = await request(app)
      .delete(`/api/admin/applications/${applicationId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
    expect(afterDeleteRes.body.error.code).toBe('APPLICATION_NOT_FOUND');

    const auditRes = await request(app)
      .get('/api/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(
      auditRes.body.data.items.some(
        (entry: { action: string; targetId: string }) =>
          entry.action === 'APPLICATION_DELETED' && entry.targetId === applicationId
      )
    ).toBe(true);
  });
});
