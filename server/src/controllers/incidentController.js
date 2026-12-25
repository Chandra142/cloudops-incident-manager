import { getIncidentActivity } from '../services/activityService.js';
import {
  addComment,
  assignIncident,
  createIncident,
  deleteIncident,
  listComments,
  listIncidents,
  resolveIncidentByIdentifier,
  updateIncident,
  updateIncidentStatus,
} from '../services/incidentService.js';
import { sendSuccess } from '../utils/response.js';

export async function list(req, res) {
  const { items, meta } = await listIncidents(req.validated.query);
  return sendSuccess(res, { data: items, meta });
}

export async function getOne(req, res) {
  const incident = await resolveIncidentByIdentifier(req.validated.params.id);
  return sendSuccess(res, { data: incident });
}

export async function create(req, res) {
  const incident = await createIncident(req.validated.body, req.user);
  return sendSuccess(res, {
    statusCode: 201,
    message: `Incident ${incident.incidentId} created successfully`,
    data: incident,
  });
}

export async function update(req, res) {
  const incident = await updateIncident(req.validated.params.id, req.validated.body, req.user);
  return sendSuccess(res, {
    message: 'Incident updated successfully',
    data: incident,
  });
}

export async function changeStatus(req, res) {
  const incident = await updateIncidentStatus(
    req.validated.params.id,
    req.validated.body,
    req.user
  );
  return sendSuccess(res, {
    message: 'Incident status updated successfully',
    data: incident,
  });
}

export async function assign(req, res) {
  const incident = await assignIncident(
    req.validated.params.id,
    req.validated.body.assignedTo,
    req.user
  );
  return sendSuccess(res, {
    message: req.validated.body.assignedTo
      ? 'Incident assigned successfully'
      : 'Incident unassigned successfully',
    data: incident,
  });
}

export async function remove(req, res) {
  const result = await deleteIncident(req.validated.params.id);
  return sendSuccess(res, {
    message: `Incident ${result.incidentId} deleted successfully`,
    data: result,
  });
}

export async function getActivity(req, res) {
  const incident = await resolveIncidentByIdentifier(req.validated.params.id, { populate: false });
  const logs = await getIncidentActivity(incident._id);
  return sendSuccess(res, { data: logs });
}

export async function getComments(req, res) {
  const comments = await listComments(req.validated.params.id);
  return sendSuccess(res, { data: comments });
}

export async function postComment(req, res) {
  const comment = await addComment(req.validated.params.id, req.validated.body.content, req.user);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Comment added successfully',
    data: comment,
  });
}
