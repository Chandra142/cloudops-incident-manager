import {
  getUserByIdWithStats,
  listUsersWithStats,
  updateOwnProfile,
} from '../services/userService.js';
import { sendSuccess } from '../utils/response.js';

export async function list(_req, res) {
  const users = await listUsersWithStats();
  return sendSuccess(res, { data: users });
}

export async function getOne(req, res) {
  const user = await getUserByIdWithStats(req.validated.params.id);
  return sendSuccess(res, { data: user });
}

export async function updateMe(req, res) {
  const user = await updateOwnProfile(req.user._id, req.validated.body);
  return sendSuccess(res, {
    message: 'Profile updated successfully',
    data: user,
  });
}
