"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ensureDefaultSeedData = ensureDefaultSeedData;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const env_1 = require("../config/env");
const AdminUser_1 = require("../models/AdminUser");
const EventConfig_1 = require("../models/EventConfig");
async function ensureDefaultSeedData() {
    const existingConfig = await EventConfig_1.EventConfig.findOne({ configKey: 'primary' });
    if (!existingConfig) {
        const defaultDeadline = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
        await EventConfig_1.EventConfig.create({
            configKey: 'primary',
            eventName: 'Meridian Summit 2026',
            eventSubtitle: 'National University Technology & Leadership Forum',
            eventDates: 'October 16–18, 2026',
            eventLocation: 'Bengaluru & Partner Campuses',
            programIntroduction: 'Campus Ambassadors serve as the primary student liaison between Meridian Summit and their institution. Selected ambassadors lead local outreach, organize pre-summit workshops, and coordinate campus delegations.',
            registrationDeadline: defaultDeadline,
            isRegistrationOpen: true,
            closedMessage: 'Campus Ambassador registrations for this cohort are currently closed. Follow our official updates for the next intake.',
            defaultQrCampaign: 'campus_poster_2026',
            registrationFields: EventConfig_1.DEFAULT_REGISTRATION_FIELDS,
            benefits: [
                {
                    title: 'Official Leadership Credential',
                    description: 'Receive a verified Campus Ambassador ID, completion certificate, and letter of recommendation upon meeting cohort milestones.',
                },
                {
                    title: 'Full Summit Access',
                    description: 'Complimentary pass to all keynote sessions, technical tracks, and the speaker networking dinner.',
                },
                {
                    title: 'Referral Milestone Rewards',
                    description: 'Track verified student registrations through your personal referral link and unlock travel stipends and merchandise kits.',
                },
                {
                    title: 'Direct Mentorship',
                    description: 'Bi-weekly office hours with summit organizers, founders, and engineering leads across partner companies.',
                },
            ],
            responsibilities: [
                'Represent Meridian Summit across student clubs, technical societies, and department notice boards.',
                'Distribute official QR registration posters and share your verified ambassador referral link.',
                'Host at least one campus briefing or info session prior to the registration deadline.',
                'Act as the point of contact for student queries and coordinate delegation attendance.',
            ],
            eligibilityCriteria: [
                'Currently enrolled full-time in an accredited undergraduate or postgraduate degree program.',
                'Strong communication skills and active involvement in campus communities or technical clubs.',
                'Available for approximately 4–5 hours per week leading up to the summit dates.',
                'Willingness to abide by the Campus Ambassador Code of Conduct and fair referral guidelines.',
            ],
            faqs: [
                {
                    question: 'Does submitting the registration form guarantee selection?',
                    answer: 'No. All submissions are placed in Pending Review status. Our organizing committee evaluates applications based on campus coverage and cohort capacity before issuing approvals.',
                },
                {
                    question: 'When will I receive my Ambassador ID and referral link?',
                    answer: 'Immediately upon approval by an administrator, the system generates your unique Ambassador ID and referral link and sends them to your registered email address.',
                },
                {
                    question: 'Can multiple ambassadors be selected from the same college?',
                    answer: 'Yes. Larger campuses or institutions with multiple engineering and management departments may have up to three ambassadors depending on student body size.',
                },
                {
                    question: 'How are referral registrations verified?',
                    answer: 'Every registration submitted via a referral link is deduplicated by email and phone number. Self-referrals and duplicate entries are automatically excluded.',
                },
            ],
            contact: {
                email: 'campus@meridiansummit.org',
                phone: '+91 80 4123 8890',
                officeHours: 'Monday to Friday, 10:00 AM – 6:00 PM IST',
                coordinatorName: 'Ananya Deshmukh, Campus Relations Lead',
            },
        });
    }
    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase() ||
        (env_1.env.NODE_ENV === 'test' ? 'admin@meridiansummit.org' : '');
    const adminPassword = process.env.ADMIN_PASSWORD ||
        (env_1.env.NODE_ENV === 'test' ? 'MeridianAdmin!2026' : '');
    const adminName = process.env.ADMIN_NAME?.trim() || 'Program Director';
    if (adminEmail && adminPassword) {
        const existingSuperAdmin = await AdminUser_1.AdminUser.findOne({ email: adminEmail });
        if (!existingSuperAdmin) {
            const passwordHash = await bcryptjs_1.default.hash(adminPassword, 12);
            await AdminUser_1.AdminUser.create({
                name: adminName,
                email: adminEmail,
                passwordHash,
                role: 'super_admin',
                isActive: true,
            });
        }
    }
    if (env_1.env.NODE_ENV === 'test') {
        const existingReviewer = await AdminUser_1.AdminUser.findOne({
            email: 'reviewer@meridiansummit.org',
        });
        if (!existingReviewer) {
            const passwordHash = await bcryptjs_1.default.hash('MeridianReview!2026', 12);
            await AdminUser_1.AdminUser.create({
                name: 'Admissions Reviewer',
                email: 'reviewer@meridiansummit.org',
                passwordHash,
                role: 'reviewer',
                isActive: true,
            });
        }
    }
}
