import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/form';
import { useGet } from '@/hooks/useApi';
import { handleFormError } from '@/hooks/useFormError';
import { cn } from '@/lib/utils';
import { homePath, useAuth } from '@/store/auth';

function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle: string; children: React.ReactNode; footer: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr] bg-background">
      <div className="flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex items-center gap-2 font-bold tracking-tight text-foreground">
            <span className="grid h-7 w-7 place-items-center rounded-md bg-accent text-xs font-bold text-accent-foreground shadow-subtle">
              C
            </span>
            <span className="text-base">CareerOS</span>
            <span className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground/80 rounded bg-muted px-1.5 py-0.5">
              by ThinkBuild
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
          <p className="mb-6 mt-1 text-xs text-muted-foreground leading-relaxed">{subtitle}</p>
          {children}
          <div className="mt-6 text-xs text-muted-foreground text-center">{footer}</div>
        </div>
      </div>
      <div className="hidden border-l border-border/80 bg-muted/30 p-12 lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center justify-between text-2xs text-muted-foreground font-semibold uppercase tracking-wider">
          <span>Enterprise Campus SaaS</span>
          <span>v2.5 Release</span>
        </div>
        <div className="space-y-4 max-w-md">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-card px-3 py-1 text-2xs font-medium text-foreground shadow-subtle">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            Institutional Placement Management Platform
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground leading-snug">
            Streamlining campus placements for universities, students & top employers.
          </h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            From eligibility criteria verification and bulk cohort importing to multi-round ATS pipelines, NAAC reports, and AI career guidance.
          </p>
          <div className="pt-4 grid grid-cols-3 gap-3 border-t border-border/70 text-xs">
            <div>
              <div className="font-bold text-foreground text-sm">Multi-Tenant</div>
              <div className="text-2xs text-muted-foreground mt-0.5">Isolated campus workspaces</div>
            </div>
            <div>
              <div className="font-bold text-foreground text-sm">Real-Time</div>
              <div className="text-2xs text-muted-foreground mt-0.5">Application & drive tracking</div>
            </div>
            <div>
              <div className="font-bold text-foreground text-sm">Audit-Ready</div>
              <div className="text-2xs text-muted-foreground mt-0.5">NIRF & NAAC exports</div>
            </div>
          </div>
        </div>
        <div className="text-2xs text-muted-foreground">
          © 2026 ThinkBuild Technologies. Enterprise Software Platform.
        </div>
      </div>
    </div>
  );
}

const loginSchema = z.object({ email: z.string().email('Enter a valid email address'), password: z.string().min(1, 'Enter your password') });

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema) });

  if (user) return <Navigate to={homePath(user.role)} replace />;

  const fillDemo = (email: string) => {
    setValue('email', email);
    setValue('password', 'Careeros@123');
  };

  return (
    <AuthLayout
      title="Institutional Sign In"
      subtitle="Access your college placement command center or student workspace."
      footer={
        <>
          New to CareerOS?{' '}
          <Link className="font-semibold text-accent hover:underline" to="/register">
            Register institution / account
          </Link>
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={handleSubmit(async (v) => {
          try {
            const u = await login(v.email, v.password);
            navigate(homePath(u.role));
          } catch (e) {
            handleFormError(e, setError);
          }
        })}
      >
        <Field label="Official Email Address" error={errors.email?.message}>
          <Input type="email" autoComplete="email" placeholder="name@college.edu or name@company.com" {...register('email')} />
        </Field>
        <Field label="Password" error={errors.password?.message}>
          <Input type="password" autoComplete="current-password" placeholder="••••••••" {...register('password')} />
        </Field>
        <Button type="submit" className="w-full" loading={isSubmitting}>
          Sign In to Workspace
        </Button>
      </form>

      {/* Enterprise Demo Quick Switcher */}
      <div className="mt-6 pt-5 border-t border-border/70">
        <div className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 text-center">
          Enterprise Demo Accounts (Password: Careeros@123)
        </div>
        <div className="grid grid-cols-2 gap-1.5 text-2xs">
          <button
            type="button"
            onClick={() => fillDemo('tpo@demo-iet.edu')}
            className="rounded border border-border/80 bg-muted/40 py-1.5 px-2 font-medium text-foreground hover:bg-muted text-left transition-colors"
          >
            🏫 Placement Officer (TPO)
          </button>
          <button
            type="button"
            onClick={() => fillDemo('student1@demo-iet.edu')}
            className="rounded border border-border/80 bg-muted/40 py-1.5 px-2 font-medium text-foreground hover:bg-muted text-left transition-colors"
          >
            🎓 Enrolled Student
          </button>
          <button
            type="button"
            onClick={() => fillDemo('recruiter@acme.dev')}
            className="rounded border border-border/80 bg-muted/40 py-1.5 px-2 font-medium text-foreground hover:bg-muted text-left transition-colors"
          >
            💼 Corporate Recruiter
          </button>
          <button
            type="button"
            onClick={() => fillDemo('admin@careeros.dev')}
            className="rounded border border-border/80 bg-muted/40 py-1.5 px-2 font-medium text-foreground hover:bg-muted text-left transition-colors"
          >
            ⚡ Super Administrator
          </button>
        </div>
      </div>
    </AuthLayout>
  );
}

const pw = z.string().min(8, 'Use at least 8 characters').regex(/[A-Za-z]/, 'Include a letter').regex(/\d/, 'Include a number');
const common = { name: z.string().min(2, 'Enter your full name'), email: z.string().email('Enter a valid email address'), password: pw };
const schemas = {
  student: z.object({ ...common, collegeCode: z.string().min(2, 'Choose your college'), enrollmentNo: z.string().min(2, 'Enter your enrollment number'), graduationYear: z.coerce.number().int().min(2020, 'Enter a valid year').max(2040), departmentId: z.string().optional() }),
  alumni: z.object({ ...common, collegeCode: z.string().min(2, 'Choose your college'), graduationYear: z.coerce.number().int().min(1990).max(2040), currentCompany: z.string().optional(), designation: z.string().optional() }),
  recruiter: z.object({ ...common, companyName: z.string().min(2, 'Enter your company name'), website: z.string().url('Enter the full website address').optional().or(z.literal('')), designation: z.string().optional() }),
};
type Kind = keyof typeof schemas;

export function RegisterPage() {
  const [kind, setKind] = useState<Kind>('student');
  const { user, register: signUp } = useAuth();
  const navigate = useNavigate();
  const colleges = useGet<{ colleges: { id: string; name: string; code: string; departments: { id: string; name: string }[] }[] }>('/public/colleges');
  const { register, handleSubmit, setError, watch, reset, formState: { errors, isSubmitting } } = useForm<Record<string, string>>({ resolver: zodResolver(schemas[kind]) as never });
  const code = watch('collegeCode');
  const deps = colleges.data?.colleges.find((c) => c.code === code)?.departments ?? [];
  if (user) return <Navigate to={homePath(user.role)} replace />;
  const needsCollege = kind !== 'recruiter';
  const err = (k: string) => errors[k]?.message as string | undefined;

  return (
    <AuthLayout title="Create your account" subtitle="Pick the role that fits you." footer={<>Already registered? <Link className="font-medium text-accent" to="/login">Sign in</Link></>}>
      <div className="mb-5 grid grid-cols-3 rounded-md border p-0.5 text-sm" role="tablist">
        {(['student', 'alumni', 'recruiter'] as Kind[]).map((k) => (
          <button key={k} role="tab" aria-selected={kind === k} type="button" onClick={() => { setKind(k); reset(); }}
            className={cn('rounded-[5px] py-1.5 font-medium capitalize', kind === k ? 'bg-accent-soft text-accent' : 'text-muted-foreground hover:text-foreground')}>{k}</button>
        ))}
      </div>
      <form className="space-y-3.5" onSubmit={handleSubmit(async (v) => {
        try {
          const body = Object.fromEntries(Object.entries(v).filter(([, x]) => x !== '' && x !== undefined));
          const u = await signUp(kind, body); navigate(homePath(u.role));
        } catch (e) { handleFormError(e, setError as never); }
      })}>
        <Field label="Full name" error={err('name')}><Input autoComplete="name" {...register('name')} /></Field>
        <Field label="Email" error={err('email')}><Input type="email" autoComplete="email" {...register('email')} /></Field>
        <Field label="Password" error={err('password')} hint="At least 8 characters with a letter and a number"><Input type="password" autoComplete="new-password" {...register('password')} /></Field>
        {needsCollege && (
          <Field label="College" error={err('collegeCode')}>
            <Select {...register('collegeCode')} defaultValue=""><option value="" disabled>Select your college</option>{colleges.data?.colleges.map((c) => <option key={c.id} value={c.code}>{c.name}</option>)}</Select>
          </Field>
        )}
        {kind === 'student' && (<>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Enrollment no." error={err('enrollmentNo')}><Input {...register('enrollmentNo')} /></Field>
            <Field label="Graduation year" error={err('graduationYear')}><Input type="number" placeholder="2027" {...register('graduationYear')} /></Field>
          </div>
          <Field label="Department" error={err('departmentId')}><Select {...register('departmentId')} defaultValue="" disabled={!deps.length}><option value="">{deps.length ? 'Select department' : 'Select a college first'}</option>{deps.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select></Field>
        </>)}
        {kind === 'alumni' && (<>
          <Field label="Graduation year" error={err('graduationYear')}><Input type="number" {...register('graduationYear')} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Company" error={err('currentCompany')}><Input {...register('currentCompany')} /></Field>
            <Field label="Designation" error={err('designation')}><Input {...register('designation')} /></Field>
          </div>
        </>)}
        {kind === 'recruiter' && (<>
          <Field label="Company name" error={err('companyName')}><Input {...register('companyName')} /></Field>
          <Field label="Company website" error={err('website')}><Input placeholder="https://" {...register('website')} /></Field>
          <Field label="Your designation" error={err('designation')}><Input {...register('designation')} /></Field>
        </>)}
        <Button type="submit" className="w-full" loading={isSubmitting}>Create account</Button>
        {kind !== 'student' && <p className="text-xs text-muted-foreground">{kind === 'alumni' ? 'Your college placement cell verifies alumni before you appear in the network.' : 'The CareerOS team reviews recruiter accounts before you can post.'}</p>}
      </form>
    </AuthLayout>
  );
}

export const NotFoundPage = () => (
  <div className="grid min-h-screen place-items-center p-6 text-center">
    <div><h1 className="text-2xl">Page not found</h1><p className="mt-1 text-sm text-muted-foreground">The page you are looking for does not exist or you do not have access.</p><Button asChild className="mt-4"><Link to="/">Back to home</Link></Button></div>
  </div>
);
