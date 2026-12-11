import mongoose from 'mongoose';
import nodemailer from 'nodemailer';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/campus_ambassador_portal_test';
process.env.PUBLIC_APP_URL = 'https://ambassadors.meridiansummit.org';
process.env.JWT_SECRET = 'test_jwt_secret_key_for_vitest_suite_32chars';
process.env.CAPTCHA_SECRET = 'test_captcha_secret_key_for_vitest_32chars';

import { createApp } from '../src/app';
import { Application } from '../src/models/Application';
import { AuditLog } from '../src/models/AuditLog';
import { EventConfig } from '../src/models/EventConfig';
import { setEmailTransporterForTests } from '../src/services/emailService';
import { ensureDefaultSeedData } from '../src/services/seedService';

const app = createApp();

describe('Campus Ambassador Portal — Full Workflow & Security Tests', () => {
  const sentEmails: Array<{ to: string; subject: string; text: string }> = [];

  beforeAll(async () => {
    await mongoose.connect(process.env.MONGODB_URI!);
    await mongoose.connection.dropDatabase();
    await ensureDefaultSeedData();
  });

  beforeEach(async () => {
    sentEmails.length = 0;
    const captureTransport = nodemailer.createTransport({
      name: 'capture',
      version: '1.0.0',
      send(mail, callback) {
        const data = mail.data;
        sentEmails.push({
          to: String(data.to || ''),
          subject: String(data.subject || ''),
          text: String(data.text || ''),
        });
        callback(null, {
          envelope: mail.message.getEnvelope(),
          messageId: `<test-${Date.now()}@meridiansummit.org>`,
          accepted: [String(data.to || '')],
          rejected: [],
          pending: [],
          response: '250 OK',
        });
      },
    });
    setEmailTransporterForTests(captureTransport);

    await Application.deleteMany({});
    await AuditLog.deleteMany({});
    await EventConfig.updateOne(
      { configKey: 'primary' },
      {
        $set: {
          isRegistrationOpen: true,
          registrationDeadline: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        },
      }
    );
  });

  afterAll(async () => {
    setEmailTransporterForTests(null);
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it('completes full workflow: QR -> Register -> Email -> Admin Approve -> Ambassador ID -> Referral Tracking -> Export', async () => {
    // 1. Public config check (no PII)
    const configRes = await request(app).get('/api/public/config').expect(200);
    expect(configRes.body.data.canAcceptRegistrations).toBe(true);
    expect(configRes.body.data.publicAppUrl).toBe('https://ambassadors.meridiansummit.org');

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
      'https://ambassadors.meridiansummit.org/register?source=qr&utm_source=qr&utm_medium=banner&utm_campaign=engineering_quad'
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
    expect(regARes.body.data.status).toBe('Pending Review');
    expect(regARes.body.data.confirmationEmailSent).toBe(true);
    expect(regARes.body.data.notice.toLowerCase()).toContain('does not guarantee selection');
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].to).toBe('riya.kulkarni@iitb.ac.in');
    expect(sentEmails[0].text).toContain(regARes.body.data.applicationId);

    // 5. Admin views stats & applications, then approves Student A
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
      pendingApplications: 1,
      approvedApplications: 0,
      rejectedApplications: 0,
      participatingColleges: 1,
      qrRegistrations: 1,
    });

    const approveRes = await request(app)
      .post(`/api/admin/applications/${regARes.body.data.applicationId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reviewNote: 'Strong campus society lead' })
      .expect(200);

    const ambassadorId = approveRes.body.data.application.ambassadorId as string;
    const referralCode = approveRes.body.data.application.referralCode as string;
    const referralLink = approveRes.body.data.application.referralLink as string;

    expect(ambassadorId).toMatch(/^AMB-\d{4}-[A-Z0-9]{4}$/);
    expect(referralCode).toMatch(/^CA[A-Z0-9]{6}$/);
    expect(referralLink).toBe(
      `https://ambassadors.meridiansummit.org/register?ref=${referralCode}`
    );
    expect(approveRes.body.data.approvalEmailSent).toBe(true);
    expect(sentEmails).toHaveLength(2);
    expect(sentEmails[1].text).toContain(ambassadorId);
    expect(sentEmails[1].text).toContain(referralLink);

    // 6. Public referral validation returns valid without PII
    const refCheckRes = await request(app)
      .get(`/api/public/referral/${referralCode}`)
      .expect(200);
    expect(refCheckRes.body.data).toEqual({
      valid: true,
      referralCode,
    });
    expect(JSON.stringify(refCheckRes.body)).not.toContain('Riya');
    expect(JSON.stringify(refCheckRes.body)).not.toContain('riya.kulkarni');

    // 7. Student B registers via referral link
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
        ref: referralCode,
      })
      .expect(201);

    expect(regBRes.body.data.status).toBe('Pending Review');

    // 8. Admin checks referral tracking leaderboard
    const referralsRes = await request(app)
      .get('/api/admin/referrals')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(referralsRes.body.data).toHaveLength(1);
    expect(referralsRes.body.data[0]).toMatchObject({
      ambassadorId,
      referralCode,
      totalReferrals: 1,
      pendingReferrals: 1,
      approvedReferrals: 0,
    });

    // 9. CSV and XLSX exports work and omit forbidden fields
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

  it('handles email transport failure gracefully without losing the application', async () => {
    const failingTransport = nodemailer.createTransport({
      name: 'failing',
      version: '1.0.0',
      send(_mail, callback) {
        callback(new Error('SMTP connection timed out'), null as never);
      },
    });
    setEmailTransporterForTests(failingTransport);

    const res = await request(app)
      .post('/api/registrations')
      .send({
        fullName: 'Vikram Singh',
        email: 'vikram@iitm.ac.in',
        phone: '9812345678',
        city: 'Chennai',
        collegeName: 'IIT Madras',
        courseDegree: 'B.Tech Aerospace',
        yearOfStudy: 'Third Year',
        agreedToTerms: true,
        consentedToDataProcessing: true,
      })
      .expect(201);

    expect(res.body.data.applicationId).toMatch(/^APP-/);
    expect(res.body.data.confirmationEmailSent).toBe(false);

    const stored = await Application.findOne({
      applicationId: res.body.data.applicationId,
    }).lean();
    expect(stored).toBeTruthy();
    expect(stored?.confirmationEmailSent).toBe(false);
    expect(stored?.lastEmailError).toContain('SMTP connection timed out');
  });
});
