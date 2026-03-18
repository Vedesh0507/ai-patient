const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  searchPatientByHealthId,
  requestPatientAccess,
  getDoctorPatients,
  getDoctorAccessRequests,
  addPrescription,
  getDoctorNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  respondToAccessRequest,
} = require('../controllers/doctorController');

router.use(protect);
router.use(authorize('doctor'));

router.get('/patient/:healthId', searchPatientByHealthId);
router.post('/request-access', requestPatientAccess);
router.post('/request-access/:requestId/respond', respondToAccessRequest);
router.get('/patients', getDoctorPatients);
router.get('/access-requests', getDoctorAccessRequests);
router.post('/prescription', addPrescription);
router.get('/notifications', getDoctorNotifications);
router.post('/notifications/:notificationId/read', markNotificationRead);
router.post('/notifications/read-all', markAllNotificationsRead);

module.exports = router;
