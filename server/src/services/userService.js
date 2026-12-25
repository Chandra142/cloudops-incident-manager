import bcrypt from 'bcrypt';
import { getEnv } from '../config/env.js';
import { Incident, User } from '../models/index.js';
import { badRequest, notFound } from '../utils/AppError.js';
import { ACTIVE_STATUSES, STATUSES } from '../utils/constants.js';

export async function listUsersWithStats() {
  const users = await User.find({}).select('-passwordHash').sort({ role: 1, name: 1 }).lean();

  const stats = await Incident.aggregate([
    { $match: { assignedTo: { $ne: null } } },
    {
      $group: {
        _id: '$assignedTo',
        assignedCount: { $sum: 1 },
        activeCount: {
          $sum: {
            $cond: [{ $in: ['$status', ACTIVE_STATUSES] }, 1, 0],
          },
        },
        resolvedCount: {
          $sum: {
            $cond: [{ $in: ['$status', [STATUSES.RESOLVED, STATUSES.CLOSED]] }, 1, 0],
          },
        },
        criticalActiveCount: {
          $sum: {
            $cond: [
              {
                $and: [{ $eq: ['$severity', 'critical'] }, { $in: ['$status', ACTIVE_STATUSES] }],
              },
              1,
              0,
            ],
          },
        },
      },
    },
  ]);

  const statsMap = new Map(stats.map((row) => [row._id.toString(), row]));

  return users.map((user) => {
    const userStats = statsMap.get(user._id.toString()) || {
      assignedCount: 0,
      activeCount: 0,
      resolvedCount: 0,
      criticalActiveCount: 0,
    };
    return {
      ...user,
      stats: {
        assignedCount: userStats.assignedCount,
        activeCount: userStats.activeCount,
        resolvedCount: userStats.resolvedCount,
        criticalActiveCount: userStats.criticalActiveCount,
      },
    };
  });
}

export async function getUserByIdWithStats(userId) {
  const user = await User.findById(userId).select('-passwordHash').lean();
  if (!user) {
    throw notFound('User not found', 'USER_NOT_FOUND');
  }

  const [assignedCount, activeCount, resolvedCount, recentAssigned] = await Promise.all([
    Incident.countDocuments({ assignedTo: user._id }),
    Incident.countDocuments({ assignedTo: user._id, status: { $in: ACTIVE_STATUSES } }),
    Incident.countDocuments({
      assignedTo: user._id,
      status: { $in: [STATUSES.RESOLVED, STATUSES.CLOSED] },
    }),
    Incident.find({ assignedTo: user._id })
      .sort({ updatedAt: -1 })
      .limit(5)
      .select('incidentId title severity status affectedService updatedAt')
      .lean(),
  ]);

  return {
    ...user,
    stats: { assignedCount, activeCount, resolvedCount },
    recentIncidents: recentAssigned,
  };
}

export async function updateOwnProfile(userId, payload) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw notFound('User not found', 'USER_NOT_FOUND');
  }

  if (payload.name !== undefined) {
    user.name = payload.name;
  }
  if (payload.title !== undefined) {
    user.title = payload.title;
  }
  if (payload.department !== undefined) {
    user.department = payload.department;
  }

  if (payload.newPassword) {
    const matches = await bcrypt.compare(payload.currentPassword, user.passwordHash);
    if (!matches) {
      throw badRequest('Current password is incorrect', 'INVALID_CURRENT_PASSWORD');
    }
    const env = getEnv();
    user.passwordHash = await bcrypt.hash(payload.newPassword, env.BCRYPT_SALT_ROUNDS);
  }

  await user.save();
  return user.toJSON();
}
