import bcrypt from 'bcrypt';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { getEnv } from '../src/config/env.js';
import { ActivityLog, Comment, Counter, Incident, User } from '../src/models/index.js';
import {
  ACTIVITY_ACTIONS,
  CATEGORIES,
  ROLES,
  SEVERITIES,
  STATUSES,
} from '../src/utils/constants.js';

dotenv.config();

/**
 * Repeatable sample-data seed script for local development and demo environments.
 * Refuses to run in production unless explicitly allowed, and avoids hardcoding
 * predictable admin credentials by reading optional env vars or generating a random password.
 */
function daysAgo(days, extraHours = 0) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  date.setUTCHours(date.getUTCHours() - extraHours);
  return date;
}

const SAMPLE_ENGINEERS = [
  {
    name: 'Aarav Nair',
    email: 'aarav.nair@cloudops.demo',
    role: ROLES.ADMIN,
    title: 'SRE Lead',
    department: 'Platform Operations',
  },
  {
    name: 'Priya Menon',
    email: 'priya.menon@cloudops.demo',
    role: ROLES.ENGINEER,
    title: 'Backend Engineer',
    department: 'API Platform',
  },
  {
    name: 'Rohan Kulkarni',
    email: 'rohan.kulkarni@cloudops.demo',
    role: ROLES.ENGINEER,
    title: 'Infrastructure Engineer',
    department: 'Cloud Infrastructure',
  },
  {
    name: 'Meera Iyer',
    email: 'meera.iyer@cloudops.demo',
    role: ROLES.ENGINEER,
    title: 'Database Reliability Engineer',
    department: 'Data Systems',
  },
];

const SAMPLE_INCIDENTS = [
  {
    title: 'Production API Gateway returning HTTP 502 spikes',
    description:
      'Elevated 502 Bad Gateway responses observed on the primary API gateway affecting checkout and auth traffic in ap-south-1. Upstream worker pool saturation began following peak traffic burst.',
    severity: SEVERITIES.CRITICAL,
    status: STATUSES.INVESTIGATING,
    category: CATEGORIES.API_FAILURE,
    affectedService: 'api-gateway',
    reporterIdx: 1,
    assigneeIdx: 0,
    createdDaysAgo: 0,
    createdExtraHours: 3,
    comment:
      'Confirmed upstream timeout spikes on worker group B. Scaling replicas and collecting Envoy logs.',
  },
  {
    title: 'Primary MongoDB replica set election delay',
    description:
      'Database connection pool exhaustion occurred during a brief heartbeat interruption on the primary node, causing read/write timeouts for 14 minutes before failover stabilized.',
    severity: SEVERITIES.CRITICAL,
    status: STATUSES.RESOLVED,
    category: CATEGORIES.DATABASE_OUTAGE,
    affectedService: 'orders-db-cluster',
    reporterIdx: 3,
    assigneeIdx: 3,
    createdDaysAgo: 2,
    resolvedAfterHours: 1.8,
    resolutionNotes:
      'Replaced degraded EBS volume on secondary node, tuned replica heartbeat timeout, and verified healthy automatic failover.',
    comment: 'Failover completed; monitoring replication lag which is now below 150ms.',
  },
  {
    title: 'Sustained high CPU utilization on billing-worker nodes',
    description:
      'Auto-scaling group billing-worker sustained 94% CPU utilization for over 25 minutes during nightly invoice reconciliation jobs, causing queue processing lag.',
    severity: SEVERITIES.HIGH,
    status: STATUSES.IN_PROGRESS,
    category: CATEGORIES.PERFORMANCE,
    affectedService: 'billing-worker',
    reporterIdx: 2,
    assigneeIdx: 2,
    createdDaysAgo: 1,
    createdExtraHours: 6,
    comment: 'Batch concurrency cap reduced temporarily while profiling the PDF generation step.',
  },
  {
    title: 'Rollback triggered for release v2.14.0 on user-service',
    description:
      'Post-deployment smoke checks detected missing environment configuration on user-service pods, resulting in CrashLoopBackOff. Automated canary rollback paused rollout at 10%.',
    severity: SEVERITIES.HIGH,
    status: STATUSES.RESOLVED,
    category: CATEGORIES.DEPLOYMENT_FAILURE,
    affectedService: 'user-service',
    reporterIdx: 1,
    assigneeIdx: 1,
    createdDaysAgo: 5,
    resolvedAfterHours: 0.9,
    resolutionNotes:
      'Rolled back deployment to v2.13.8, restored missing secret key reference in deployment manifest, and verified canary health checks.',
  },
  {
    title: 'TLS certificate expiring soon on staging ingress',
    description:
      'Automated certificate monitoring flagged the wildcard TLS certificate for staging ingress endpoints expiring within 72 hours after DNS validation renewal failed.',
    severity: SEVERITIES.MEDIUM,
    status: STATUSES.OPEN,
    category: CATEGORIES.SECURITY,
    affectedService: 'staging-ingress',
    reporterIdx: 0,
    assigneeIdx: null,
    createdDaysAgo: 3,
  },
  {
    title: 'Intermittent packet loss between us-east and eu-west VPCs',
    description:
      'Cross-region service mesh telemetry shows 3.2% packet loss over the primary transit peering link, adding 180ms tail latency to analytics sync requests.',
    severity: SEVERITIES.HIGH,
    status: STATUSES.INVESTIGATING,
    category: CATEGORIES.NETWORK_ISSUE,
    affectedService: 'vpc-peering-mesh',
    reporterIdx: 2,
    assigneeIdx: 2,
    createdDaysAgo: 4,
    comment:
      'Opened carrier ticket and switched non-critical replication traffic to the backup tunnel.',
  },
  {
    title: 'Gradual memory leak in notification-dispatcher containers',
    description:
      'Heap usage grows steadily by ~40MB/hour in notification-dispatcher workers, leading to OOMKilled restarts roughly every 36 hours.',
    severity: SEVERITIES.MEDIUM,
    status: STATUSES.IN_PROGRESS,
    category: CATEGORIES.PERFORMANCE,
    affectedService: 'notification-dispatcher',
    reporterIdx: 1,
    assigneeIdx: 1,
    createdDaysAgo: 6,
    comment: 'Heap snapshot points to unclosed HTTP keep-alive event listeners on retry paths.',
  },
  {
    title: 'Object storage archival bucket nearing 90% quota',
    description:
      'Cold backup bucket retention jobs failed to purge snapshots older than 90 days, driving storage utilization above warning threshold.',
    severity: SEVERITIES.LOW,
    status: STATUSES.RESOLVED,
    category: CATEGORIES.STORAGE,
    affectedService: 'backup-archive-s3',
    reporterIdx: 2,
    assigneeIdx: 2,
    createdDaysAgo: 9,
    resolvedAfterHours: 4.5,
    resolutionNotes:
      'Fixed lifecycle expiration policy prefix filter and verified archival cleanup reclaimed 1.8 TB of expired snapshots.',
  },
  {
    title: 'Read-replica node unreachable in eu-central-1',
    description:
      'Scheduled kernel patch reboot did not bring secondary analytics replica back online within the 10-minute health window.',
    severity: SEVERITIES.CRITICAL,
    status: STATUSES.CLOSED,
    category: CATEGORIES.SERVER_DOWNTIME,
    affectedService: 'analytics-replica-eu',
    reporterIdx: 3,
    assigneeIdx: 3,
    createdDaysAgo: 12,
    resolvedAfterHours: 2.4,
    closedAfterHours: 14,
    resolutionNotes:
      'Recovered instance from console after resolving systemd mount conflict on /var/lib/mongodb. Verified full replication catch-up and closed after 12h observation.',
  },
  {
    title: 'Rate limiter rejecting legitimate webhook retries',
    description:
      'Partner webhook delivery endpoints experienced 429 responses after IP allowlist updates dropped CIDR entries for two webhook NAT gateways.',
    severity: SEVERITIES.MEDIUM,
    status: STATUSES.RESOLVED,
    category: CATEGORIES.API_FAILURE,
    affectedService: 'webhook-ingress',
    reporterIdx: 0,
    assigneeIdx: 1,
    createdDaysAgo: 15,
    resolvedAfterHours: 1.2,
    resolutionNotes:
      'Restored missing NAT gateway CIDR blocks to rate limiter bypass configuration and replayed failed webhook deliveries.',
  },
  {
    title: 'CI pipeline artifact cache disk exhaustion',
    description:
      'Self-hosted build runner ran out of ephemeral SSD storage during container image builds, halting frontend and backend deployments.',
    severity: SEVERITIES.HIGH,
    status: STATUSES.CLOSED,
    category: CATEGORIES.STORAGE,
    affectedService: 'ci-build-runners',
    reporterIdx: 2,
    assigneeIdx: 0,
    createdDaysAgo: 18,
    resolvedAfterHours: 3.0,
    closedAfterHours: 20,
    resolutionNotes:
      'Pruned stale Docker build layers, added automated nightly disk cleanup cron job, and doubled runner scratch volume size.',
  },
  {
    title: 'Elevated DNS lookup latency in internal service discovery',
    description:
      'Intermittent CoreDNS query delays causing 150ms+ connection setup overhead for short-lived cron jobs.',
    severity: SEVERITIES.LOW,
    status: STATUSES.OPEN,
    category: CATEGORIES.NETWORK_ISSUE,
    affectedService: 'coredns-cluster',
    reporterIdx: 3,
    assigneeIdx: null,
    createdDaysAgo: 7,
  },
  {
    title: 'Suspicious brute-force login burst detected on auth-service',
    description:
      'Security alerts triggered after 1,400 failed authentication requests originated from a rotating IP range targeting non-existent accounts.',
    severity: SEVERITIES.HIGH,
    status: STATUSES.RESOLVED,
    category: CATEGORIES.SECURITY,
    affectedService: 'auth-service',
    reporterIdx: 0,
    assigneeIdx: 0,
    createdDaysAgo: 11,
    resolvedAfterHours: 0.6,
    resolutionNotes:
      'Blocked offending ASN ranges at WAF edge, tightened auth rate limit thresholds, and confirmed zero compromised accounts.',
  },
  {
    title: 'Search indexer lagging behind primary write stream',
    description:
      'Document indexing queue fell 45,000 events behind during bulk catalog import, delaying incident search updates.',
    severity: SEVERITIES.MEDIUM,
    status: STATUSES.CLOSED,
    category: CATEGORIES.SERVER_DOWNTIME,
    affectedService: 'search-indexer',
    reporterIdx: 1,
    assigneeIdx: 3,
    createdDaysAgo: 21,
    resolvedAfterHours: 5.2,
    closedAfterHours: 28,
    resolutionNotes:
      'Increased consumer partition count from 2 to 6 and introduced backpressure throttling on bulk imports.',
  },
];

async function runSeed() {
  const env = getEnv();

  if (env.isProd && process.env.ALLOW_SAMPLE_SEED !== 'true') {
    console.error(
      '[seed] Refusing to insert sample data in production. Set ALLOW_SAMPLE_SEED=true only for isolated demo environments.'
    );
    process.exit(1);
  }

  await connectDatabase(env.MONGODB_URI);

  try {
    const demoPassword =
      process.env.SEED_USER_PASSWORD || crypto.randomBytes(12).toString('base64url') + 'A1';
    const passwordHash = await bcrypt.hash(demoPassword, env.BCRYPT_SALT_ROUNDS);

    const users = [];
    let createdUsers = 0;

    for (const def of SAMPLE_ENGINEERS) {
      let user = await User.findOne({ email: def.email });
      if (!user) {
        user = await User.create({
          ...def,
          passwordHash,
        });
        createdUsers += 1;
      }
      users.push(user);
    }

    const existingSampleCount = await Incident.countDocuments({ isSampleData: true });
    if (existingSampleCount > 0) {
      console.log(
        `[seed] Found ${existingSampleCount} existing sample incidents. Skipping duplicate insertion.`
      );
      console.log(`[seed] Demo accounts ensured (${createdUsers} newly created).`);
      return;
    }

    for (const item of SAMPLE_INCIDENTS) {
      const seq = await Counter.getNextSequence('incident');
      const incidentId = `INC-${String(seq).padStart(4, '0')}`;
      const createdAt = daysAgo(item.createdDaysAgo, item.createdExtraHours || 0);
      const resolvedAt = item.resolvedAfterHours
        ? new Date(createdAt.getTime() + item.resolvedAfterHours * 60 * 60 * 1000)
        : null;
      const closedAt = item.closedAfterHours
        ? new Date(createdAt.getTime() + item.closedAfterHours * 60 * 60 * 1000)
        : null;
      const updatedAt = closedAt || resolvedAt || createdAt;

      const reporter = users[item.reporterIdx];
      const assignee = item.assigneeIdx !== null ? users[item.assigneeIdx] : null;

      const incident = await Incident.create({
        incidentId,
        title: item.title,
        description: item.description,
        severity: item.severity,
        status: item.status,
        category: item.category,
        affectedService: item.affectedService,
        reportedBy: reporter._id,
        assignedTo: assignee ? assignee._id : null,
        resolutionNotes: item.resolutionNotes || '',
        resolvedAt,
        closedAt,
        isSampleData: true,
        createdAt,
        updatedAt,
      });

      const logs = [
        {
          incident: incident._id,
          user: reporter._id,
          action: ACTIVITY_ACTIONS.INCIDENT_CREATED,
          previousValue: null,
          updatedValue: { incidentId, severity: item.severity, status: STATUSES.OPEN },
          summary: `Created ${incidentId} with ${item.severity} severity`,
          createdAt,
        },
      ];

      if (assignee) {
        logs.push({
          incident: incident._id,
          user: users[0]._id,
          action: ACTIVITY_ACTIONS.INCIDENT_ASSIGNED,
          previousValue: null,
          updatedValue: assignee.name,
          summary: `Assigned incident to ${assignee.name}`,
          createdAt: new Date(createdAt.getTime() + 10 * 60 * 1000),
        });
      }

      if (item.comment && assignee) {
        const commentTime = new Date(createdAt.getTime() + 25 * 60 * 1000);
        await Comment.create({
          incident: incident._id,
          author: assignee._id,
          content: item.comment,
          createdAt: commentTime,
          updatedAt: commentTime,
        });
        logs.push({
          incident: incident._id,
          user: assignee._id,
          action: ACTIVITY_ACTIONS.COMMENT_ADDED,
          previousValue: null,
          updatedValue: item.comment.slice(0, 77),
          summary: `${assignee.name} added a comment`,
          createdAt: commentTime,
        });
      }

      if (
        item.status !== STATUSES.OPEN &&
        item.status !== STATUSES.RESOLVED &&
        item.status !== STATUSES.CLOSED
      ) {
        logs.push({
          incident: incident._id,
          user: assignee ? assignee._id : reporter._id,
          action: ACTIVITY_ACTIONS.STATUS_CHANGED,
          previousValue: STATUSES.OPEN,
          updatedValue: item.status,
          summary: `Changed status from open to ${item.status.replace('_', ' ')}`,
          createdAt: new Date(createdAt.getTime() + 18 * 60 * 1000),
        });
      }

      if (resolvedAt) {
        logs.push({
          incident: incident._id,
          user: assignee ? assignee._id : reporter._id,
          action: ACTIVITY_ACTIONS.INCIDENT_RESOLVED,
          previousValue: STATUSES.IN_PROGRESS,
          updatedValue: STATUSES.RESOLVED,
          summary: 'Resolved incident',
          createdAt: resolvedAt,
        });
      }

      if (closedAt) {
        logs.push({
          incident: incident._id,
          user: users[0]._id,
          action: ACTIVITY_ACTIONS.INCIDENT_CLOSED,
          previousValue: STATUSES.RESOLVED,
          updatedValue: STATUSES.CLOSED,
          summary: 'Closed resolved incident',
          createdAt: closedAt,
        });
      }

      await ActivityLog.insertMany(logs);
    }

    console.log(
      `[seed] Successfully seeded ${SAMPLE_INCIDENTS.length} sample incidents and ${createdUsers} new demo accounts.`
    );
    if (createdUsers > 0 && !process.env.SEED_USER_PASSWORD) {
      console.log(
        '[seed] One-time generated password for newly created demo accounts:',
        demoPassword
      );
      console.log(
        '[seed] (Set SEED_USER_PASSWORD in your local .env if you want a custom local password.)'
      );
    }
  } finally {
    await disconnectDatabase();
  }
}

runSeed().catch((err) => {
  console.error('[seed] Failed:', err.message);
  process.exit(1);
});
