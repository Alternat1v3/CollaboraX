import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Monitor, Moon, Sun, Upload } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { useAuth, useMe } from '../context/auth';
import { useTheme, type ThemePref } from '../context/theme';
import { useToast } from '../context/toast';
import { PageBody, TopBar } from '../components/layout/AppShell';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { Card, PageHeader, Segmented } from '../components/ui/misc';

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-4 py-6 md:grid-cols-[220px_1fr] md:gap-8">
      <div>
        <h2 className="text-sm font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-fg-muted">{description}</p>
      </div>
      <div>{children}</div>
    </div>
  );
}

export default function Settings() {
  const me = useMe();
  const { updateUser } = useAuth();
  const { pref, setPref } = useTheme();
  const toast = useToast();
  const file = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const { data: meta } = useQuery({ queryKey: ['meta'], queryFn: api.meta });

  const upload = async (f: File) => {
    if (f.size > 4 * 1024 * 1024) {
      toast.error('That image is too large', 'Choose one under 4 MB.');
      return;
    }
    setUploading(true);
    try {
      const { fileUrl } = await api.users.upload(f);
      const { user } = await api.users.updateAvatar(me._id, fileUrl);
      updateUser({ avatarUrl: user.avatarUrl });
      toast.success('Photo updated');
    } catch (err) {
      toast.error('Upload failed', errorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <TopBar crumbs={[{ label: 'Settings' }]} />
      <PageBody>
        <div className="mx-auto max-w-4xl px-4 py-8 md:px-8">
          <PageHeader title="Settings" description="Your profile and how CollaboraX looks on this device." />
          <Card className="divide-y divide-line px-6">
            <Section title="Profile" description="How teammates see you on boards and in messages.">
              <div className="flex items-center gap-4">
                <Avatar user={me} size={64} />
                <div className="min-w-0">
                  <p className="text-base font-semibold">{me.name}</p>
                  <p className="text-sm text-fg-muted">{me.email}</p>
                  <input ref={file} type="file" accept="image/png,image/jpeg" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
                  <Button
                    size="sm"
                    className="mt-3"
                    icon={<Upload size={14} />}
                    loading={uploading}
                    disabled={meta?.demo}
                    title={meta?.demo ? 'Photo upload is off in the demo' : undefined}
                    onClick={() => file.current?.click()}
                  >
                    Upload photo
                  </Button>
                  {meta?.demo && <p className="mt-1.5 text-xs text-fg-subtle">Photo upload needs Cloudinary and is off in the local demo.</p>}
                </div>
              </div>
            </Section>
            <Section title="Appearance" description="System follows your operating system setting.">
              <Segmented<ThemePref>
                value={pref}
                onChange={setPref}
                options={[
                  { value: 'light', label: 'Light', icon: Sun },
                  { value: 'dark', label: 'Dark', icon: Moon },
                  { value: 'system', label: 'System', icon: Monitor },
                ]}
              />
            </Section>
            <Section title="Keyboard" description="Shortcuts that work on a project board.">
              <dl className="space-y-2 text-sm">
                <div className="flex items-center justify-between"><dt className="text-fg-muted">New task</dt><dd><kbd className="rounded border border-line bg-subtle px-1.5 text-xs">C</kbd></dd></div>
                <div className="flex items-center justify-between"><dt className="text-fg-muted">Open a focused card</dt><dd><kbd className="rounded border border-line bg-subtle px-1.5 text-xs">Enter</kbd></dd></div>
                <div className="flex items-center justify-between"><dt className="text-fg-muted">Pick up and move a card</dt><dd><kbd className="rounded border border-line bg-subtle px-1.5 text-xs">Space</kbd> then arrow keys</dd></div>
                <div className="flex items-center justify-between"><dt className="text-fg-muted">Close a panel or dialog</dt><dd><kbd className="rounded border border-line bg-subtle px-1.5 text-xs">Esc</kbd></dd></div>
              </dl>
            </Section>
          </Card>
        </div>
      </PageBody>
    </>
  );
}
