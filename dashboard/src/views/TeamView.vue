<template>
  <div class="page-header">
    <div>
      <h1>Team</h1>
      <p class="hint">
        People who can sign in to this dashboard. Admins can also add, edit and remove team members.
      </p>
    </div>
    <Button label="Add team member" icon="pi pi-user-plus" @click="openCreate" />
  </div>

  <Message v-if="loadError" severity="error" :closable="false">{{ loadError }}</Message>

  <div class="page-card">
    <DataTable :value="rows" :loading="loading" rowHover>
      <Column header="Name">
        <template #body="{ data }">
          <div class="member">
            <span class="member-avatar">{{ initials(data) }}</span>
            <span>
              <strong>{{ data.name || '—' }}</strong>
              <Tag v-if="data.id === auth.user?.id" value="You" severity="secondary" class="ml-2" />
            </span>
          </div>
        </template>
      </Column>
      <Column field="email" header="Email" />
      <Column header="Role">
        <template #body="{ data }">
          <Tag :value="roleName(data.role)" :severity="data.role === 'admin' ? 'danger' : 'info'" />
        </template>
      </Column>
      <Column header="Added">
        <template #body="{ data }">{{ formatDate(data.created) }}</template>
      </Column>
      <Column header="" style="width: 7rem">
        <template #body="{ data }">
          <Button icon="pi pi-pencil" text rounded aria-label="Edit" @click="openEdit(data)" />
          <Button
            icon="pi pi-trash"
            text
            rounded
            severity="danger"
            aria-label="Remove"
            :disabled="data.id === auth.user?.id"
            v-tooltip.left="data.id === auth.user?.id ? 'You cannot remove yourself' : ''"
            @click="confirmRemove(data)"
          />
        </template>
      </Column>
    </DataTable>
  </div>

  <Dialog
    v-model:visible="dialogOpen"
    :header="editing ? 'Edit team member' : 'Add team member'"
    modal
    :style="{ width: 'min(520px, 96vw)' }"
  >
    <div class="field-grid">
      <div>
        <label for="tm-name">Full name</label>
        <InputText id="tm-name" v-model="form.name" class="w-full" autocomplete="off" />
      </div>
      <div>
        <label for="tm-email">Email (used to sign in)</label>
        <InputText id="tm-email" v-model="form.email" type="email" class="w-full" autocomplete="off" />
      </div>
      <div>
        <label>Role</label>
        <div class="role-options">
          <label
            v-for="r in roles"
            :key="r.value"
            class="role-option"
            :class="{ 'role-option--active': form.role === r.value, 'role-option--disabled': lockOwnRole }"
          >
            <RadioButton v-model="form.role" :value="r.value" :disabled="lockOwnRole" />
            <span>
              <strong>{{ r.label }}</strong>
              <small>{{ r.text }}</small>
            </span>
          </label>
        </div>
        <p v-if="lockOwnRole" class="hint">You cannot change your own role.</p>
      </div>
      <div>
        <label for="tm-password">{{ editing ? 'New password (leave empty to keep the current one)' : 'Password' }}</label>
        <div class="password-row">
          <InputText id="tm-password" v-model="form.password" class="w-full" autocomplete="new-password" />
          <Button type="button" label="Generate" icon="pi pi-refresh" severity="secondary" outlined @click="generate" />
        </div>
        <p class="hint">At least 10 characters. Share it privately; they can change it under Settings after signing in.</p>
      </div>
    </div>
    <Message v-if="formError" severity="error" :closable="false" class="mt-3">{{ formError }}</Message>
    <template #footer>
      <Button label="Cancel" severity="secondary" text @click="dialogOpen = false" />
      <Button :label="editing ? 'Save changes' : 'Add member'" icon="pi pi-check" :loading="saving" @click="submit" />
    </template>
  </Dialog>

  <Dialog v-model:visible="credentialsOpen" header="Sign-in details" modal :style="{ width: 'min(520px, 96vw)' }">
    <p class="hint">Send these to {{ credentials.name || 'the new team member' }} privately. The password is not shown again.</p>
    <pre class="credentials">{{ credentialsText }}</pre>
    <template #footer>
      <Button label="Copy" icon="pi pi-copy" severity="secondary" outlined @click="copyCredentials" />
      <Button label="Done" icon="pi pi-check" @click="credentialsOpen = false" />
    </template>
  </Dialog>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import DataTable from 'primevue/datatable';
import Column from 'primevue/column';
import Button from 'primevue/button';
import Dialog from 'primevue/dialog';
import InputText from 'primevue/inputtext';
import RadioButton from 'primevue/radiobutton';
import Tag from 'primevue/tag';
import Message from 'primevue/message';
import { useConfirm } from 'primevue/useconfirm';
import { useToast } from 'primevue/usetoast';
import { useAuthStore } from '@/stores/auth';
import { COLLECTIONS, describePbError, getPublicSiteUrl, pb } from '@/lib/pb';

const auth = useAuthStore();
const confirm = useConfirm();
const toast = useToast();

const roles = [
  { value: 'staff', label: 'Staff', text: 'Edits pages, tours, places, FAQ and media, and handles enquiries.' },
  { value: 'admin', label: 'Admin', text: 'Everything staff can do, plus adding and removing team members.' },
];

const rows = ref([]);
const loading = ref(true);
const loadError = ref('');
const dialogOpen = ref(false);
const editing = ref(null);
const saving = ref(false);
const formError = ref('');
const form = reactive({ name: '', email: '', role: 'staff', password: '' });
const credentialsOpen = ref(false);
const credentials = reactive({ name: '', email: '', password: '' });

const lockOwnRole = computed(() => Boolean(editing.value && editing.value.id === auth.user?.id));

const dashboardUrl = typeof window !== 'undefined' ? window.location.origin : '';
const credentialsText = computed(
  () =>
    `Mambeu dashboard: ${dashboardUrl}\nEmail: ${credentials.email}\nPassword: ${credentials.password}\n\nWebsite: ${getPublicSiteUrl()}`,
);

async function load() {
  loading.value = true;
  loadError.value = '';
  try {
    rows.value = await pb.collection(COLLECTIONS.staff).getFullList({ sort: 'name' });
  } catch (e) {
    loadError.value = describePbError(e, 'Could not load the team.');
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function roleName(role) {
  return role === 'admin' ? 'Admin' : 'Staff';
}

function initials(row) {
  const src = String(row.name || row.email || '?').trim();
  const parts = src.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || '?';
}

function formatDate(iso) {
  return iso ? new Date(iso).toLocaleDateString() : '';
}

/** Readable random password: no look-alike characters. */
function generate() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const bytes = new Uint32Array(14);
  crypto.getRandomValues(bytes);
  form.password = Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

function openCreate() {
  editing.value = null;
  Object.assign(form, { name: '', email: '', role: 'staff', password: '' });
  generate();
  formError.value = '';
  dialogOpen.value = true;
}

function openEdit(row) {
  editing.value = row;
  Object.assign(form, { name: row.name || '', email: row.email || '', role: row.role || 'staff', password: '' });
  formError.value = '';
  dialogOpen.value = true;
}

function validate() {
  if (!form.name.trim()) return 'Enter their name.';
  if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return 'Enter a valid email address.';
  if (!editing.value || form.password) {
    if (form.password.length < 10) return 'The password needs at least 10 characters.';
  }
  return '';
}

async function submit() {
  formError.value = validate();
  if (formError.value) return;
  saving.value = true;
  const email = form.email.trim();
  try {
    if (editing.value) {
      const data = { name: form.name.trim() };
      if (email !== editing.value.email) data.email = email;
      if (!lockOwnRole.value) data.role = form.role;
      if (form.password) {
        data.password = form.password;
        data.passwordConfirm = form.password;
      }
      await pb.collection(COLLECTIONS.staff).update(editing.value.id, data);
      toast.add({ severity: 'success', summary: 'Saved', life: 2500 });
      if (form.password && !lockOwnRole.value) {
        Object.assign(credentials, { name: form.name.trim(), email, password: form.password });
        credentialsOpen.value = true;
      }
    } else {
      await pb.collection(COLLECTIONS.staff).create({
        name: form.name.trim(),
        email,
        emailVisibility: true,
        verified: true,
        role: form.role,
        password: form.password,
        passwordConfirm: form.password,
      });
      Object.assign(credentials, { name: form.name.trim(), email, password: form.password });
      credentialsOpen.value = true;
    }
    dialogOpen.value = false;
    await load();
  } catch (e) {
    formError.value = describePbError(e, 'Could not save.');
  } finally {
    saving.value = false;
  }
}

function confirmRemove(row) {
  confirm.require({
    header: 'Remove team member',
    message: `Remove ${row.name || row.email}? They will no longer be able to sign in.`,
    acceptLabel: 'Remove',
    rejectLabel: 'Cancel',
    acceptProps: { severity: 'danger' },
    accept: async () => {
      try {
        await pb.collection(COLLECTIONS.staff).delete(row.id);
        toast.add({ severity: 'success', summary: 'Removed', life: 2500 });
        await load();
      } catch (e) {
        toast.add({ severity: 'error', summary: 'Could not remove', detail: describePbError(e), life: 5000 });
      }
    },
  });
}

async function copyCredentials() {
  try {
    await navigator.clipboard.writeText(credentialsText.value);
    toast.add({ severity: 'success', summary: 'Copied', life: 2000 });
  } catch {
    toast.add({ severity: 'warn', summary: 'Copy failed', detail: 'Select the text and copy it by hand.', life: 4000 });
  }
}
</script>

<style scoped>
.w-full {
  width: 100%;
}
label {
  display: block;
  font-weight: 600;
  margin-bottom: 0.35rem;
}
.member {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}
.member-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 999px;
  background: var(--p-primary-50, #fef2f2);
  color: var(--p-primary-600, #dc2626);
  font-weight: 700;
  font-size: 0.8rem;
}
.ml-2 {
  margin-left: 0.5rem;
}
.mt-3 {
  margin-top: 0.75rem;
}
.role-options {
  display: grid;
  gap: 0.5rem;
}
.role-option {
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
  padding: 0.75rem;
  border: 1px solid var(--p-content-border-color, #e5e7eb);
  border-radius: 0.6rem;
  font-weight: 400;
  cursor: pointer;
  margin: 0;
}
.role-option--active {
  border-color: var(--p-primary-color, #ef4444);
}
.role-option--disabled {
  cursor: default;
  opacity: 0.7;
}
.role-option small {
  display: block;
  color: var(--p-text-muted-color, #6b7280);
}
.password-row {
  display: flex;
  gap: 0.5rem;
}
.credentials {
  background: var(--p-surface-100, #f3f4f6);
  padding: 1rem;
  border-radius: 8px;
  white-space: pre-wrap;
  font-size: 0.9rem;
}
</style>
