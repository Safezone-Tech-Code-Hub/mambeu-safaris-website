<template>
  <div class="page-header">
    <h1>Settings</h1>
  </div>
  <div class="page-card field-grid account-card">
    <h3>My account</h3>
    <p class="hint">Signed in as {{ auth.user?.email }} · {{ auth.isAdmin ? 'Admin' : 'Staff' }}</p>
    <div>
      <label for="me-name">Your name</label>
      <div class="row">
        <InputText id="me-name" v-model="myName" class="w-full" />
        <Button label="Save name" severity="secondary" outlined :loading="savingName" @click="saveName" />
      </div>
    </div>
    <div>
      <label>Change password</label>
      <div class="password-grid">
        <Password v-model="pw.old" placeholder="Current password" :feedback="false" toggleMask inputClass="w-full" />
        <Password v-model="pw.next" placeholder="New password (10+ characters)" :feedback="false" toggleMask inputClass="w-full" />
        <Password v-model="pw.confirm" placeholder="Repeat new password" :feedback="false" toggleMask inputClass="w-full" />
      </div>
      <Button label="Change password" icon="pi pi-key" class="mt-2" :loading="savingPw" @click="changePassword" />
    </div>
    <Message v-if="accountError" severity="error" :closable="false">{{ accountError }}</Message>
  </div>

  <div class="page-card field-grid">
    <Message severity="info" :closable="false">
      PocketBase URL: {{ pbUrl }} · Public site: {{ siteUrl }}
    </Message>
    <h3>Publish website</h3>
    <p class="hint">
      After editing content, rebuild the static site on the VPS so visitors see changes.
      Set <code>VITE_PUBLISH_WEBHOOK_URL</code> in the dashboard build to call an internal hook,
      or run manually:
    </p>
    <pre class="code">cd ~/production/applications/mambeu-safaris-website
POCKETBASE_URL={{ pbUrl }} docker compose up -d --build</pre>
    <h3>First-time setup</h3>
    <pre class="code">npm run seed:pb</pre>
    <p class="hint">Run from the website repo with PocketBase admin credentials in pocketbase/.env</p>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue';
import Button from 'primevue/button';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import Password from 'primevue/password';
import { useToast } from 'primevue/usetoast';
import { useAuthStore } from '@/stores/auth';
import { COLLECTIONS, describePbError, getPbUrl, getPublicSiteUrl, pb } from '@/lib/pb';

const auth = useAuthStore();
const toast = useToast();
const myName = ref(auth.user?.name || '');
const pw = reactive({ old: '', next: '', confirm: '' });
const savingName = ref(false);
const savingPw = ref(false);
const accountError = ref('');

async function saveName() {
  accountError.value = '';
  savingName.value = true;
  try {
    const rec = await pb.collection(COLLECTIONS.staff).update(auth.user.id, { name: myName.value.trim() });
    pb.authStore.save(pb.authStore.token, rec);
    toast.add({ severity: 'success', summary: 'Name saved', life: 2500 });
  } catch (e) {
    accountError.value = describePbError(e, 'Could not save your name.');
  } finally {
    savingName.value = false;
  }
}

async function changePassword() {
  accountError.value = '';
  if (pw.next.length < 10) {
    accountError.value = 'The new password needs at least 10 characters.';
    return;
  }
  if (pw.next !== pw.confirm) {
    accountError.value = 'The new passwords do not match.';
    return;
  }
  savingPw.value = true;
  const email = auth.user.email;
  try {
    await pb.collection(COLLECTIONS.staff).update(auth.user.id, {
      oldPassword: pw.old,
      password: pw.next,
      passwordConfirm: pw.confirm,
    });
    // Changing the password signs out every session, including this one: sign straight back in.
    await auth.login(email, pw.next);
    Object.assign(pw, { old: '', next: '', confirm: '' });
    toast.add({ severity: 'success', summary: 'Password changed', life: 2500 });
  } catch (e) {
    accountError.value = describePbError(e, 'Could not change your password. Check your current password.');
  } finally {
    savingPw.value = false;
  }
}

const pbUrl = getPbUrl();
const siteUrl = getPublicSiteUrl();
</script>

<style scoped>
.account-card {
  margin-bottom: 1.5rem;
}
label {
  display: block;
  font-weight: 600;
  margin-bottom: 0.35rem;
}
.w-full {
  width: 100%;
}
.row {
  display: flex;
  gap: 0.5rem;
}
.password-grid {
  display: grid;
  gap: 0.5rem;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
}
.password-grid :deep(.p-password) {
  width: 100%;
}
.mt-2 {
  margin-top: 0.5rem;
}
.code {
  background: var(--p-surface-100);
  padding: 1rem;
  border-radius: 8px;
  overflow: auto;
  font-size: 0.85rem;
}
</style>
