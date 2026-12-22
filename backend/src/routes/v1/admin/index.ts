import { Router } from 'express';
import { adminAuthRouter } from './auth.routes';
import { adminRolesRouter } from './roles.routes';
import { adminUsersRouter } from './users.routes';
import { adminServicesRouter } from './services.routes';
import { adminEnquiriesRouter } from './enquiries.routes';
import { adminFollowUpsRouter } from './followUps.routes';
import { adminActivityLogsRouter } from './activityLogs.routes';
import { adminCustomersRouter } from './customers.routes';
import { adminWebsiteRouter } from './website.routes';
import { adminDashboardRouter } from './dashboard.routes';
import { adminSettingsRouter } from './settings.routes';
import { adminPanjangamRouter } from './panjangam.routes';

const adminRouter = Router();

adminRouter.use('/auth', adminAuthRouter);
adminRouter.use('/dashboard', adminDashboardRouter);
adminRouter.use('/', adminRolesRouter); // mounts /permissions and /roles
adminRouter.use('/users', adminUsersRouter);
adminRouter.use('/services', adminServicesRouter);
adminRouter.use('/enquiries', adminEnquiriesRouter);
adminRouter.use('/', adminFollowUpsRouter); // mounts /follow-ups and /enquiries/:enquiryId/follow-ups
adminRouter.use('/customers', adminCustomersRouter);
adminRouter.use('/website-content', adminWebsiteRouter);
adminRouter.use('/panjangam', adminPanjangamRouter);
adminRouter.use('/activity-logs', adminActivityLogsRouter);
adminRouter.use('/settings', adminSettingsRouter);

export { adminRouter };
