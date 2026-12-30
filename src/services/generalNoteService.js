import api from './api.js';
import { unwrap } from '../utils/helpers.js';

const generalNoteService = {
  async list() {
    return unwrap(await api.get('/notes'));
  },
  async create({ title, description, status }) {
    return unwrap(await api.post('/notes', { title, description, status }));
  },
  async update(id, changes) {
    return unwrap(await api.put(`/notes/${id}`, changes));
  },
  async remove(id) {
    return unwrap(await api.delete(`/notes/${id}`));
  },
};

export default generalNoteService;
