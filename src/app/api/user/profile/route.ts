import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';
import { query } from '@/lib/db';
import { BLOCKED_ACCOUNT_MESSAGE, ensureWriterQuotaColumns, normalizeAccountStatus } from '@/lib/writerQuota';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const queryEmail = searchParams.get('email');
    const querySlug = searchParams.get('slug');
    const queryId = searchParams.get('id');
    const cookieStore = await cookies();
    const cookieEmail = cookieStore.get('user_email')?.value;
    const cookieRole = cookieStore.get('user_role')?.value;

    let users: any[] = [];
    if (queryId) {
      users = await query<any[]>(
        'SELECT id, name, email, role, avatar, bio, writer_name, linkedin_url, created_at FROM users WHERE id = ? LIMIT 1',
        [queryId]
      );
    } else if (querySlug) {
      const allUsers = await query<any[]>(
        'SELECT id, name, email, role, avatar, bio, writer_name, linkedin_url, created_at FROM users'
      );
      const allSettings = await query<any[]>(
        'SELECT user_email, bio, writer_name, linkedin_url, avatar FROM user_settings'
      );
      const cleanSlug = querySlug.toLowerCase().trim().replace(/[^a-z0-9]/g, '');

      const matchedUser = allUsers.find((u) => {
        const s = allSettings.find((st) => (st.user_email || '').toLowerCase() === (u.email || '').toLowerCase()) || {};
        const effectiveWriterName = s.writer_name || u.writer_name || '';
        const slugName = (u.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const slugWriter = effectiveWriterName.toLowerCase().replace(/[^a-z0-9]/g, '');
        const slugEmail = (u.email || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const emailPrefix = (u.email || '').split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '');

        if (slugWriter && slugWriter === cleanSlug) return true;
        if (slugName && slugName === cleanSlug) return true;
        if (slugEmail === cleanSlug || emailPrefix === cleanSlug) return true;
        if ((cleanSlug === 'writer' || cleanSlug === 'writter' || cleanSlug === 'writeraccount') && u.role === 'writer') return true;
        if (String(u.id) === querySlug) return true;

        if (cleanSlug.length > 3 && (slugName.includes(cleanSlug) || cleanSlug.includes(slugName))) return true;
        if (cleanSlug.length > 3 && slugWriter && (slugWriter.includes(cleanSlug) || cleanSlug.includes(slugWriter))) return true;

        return false;
      });

      if (matchedUser) {
        users = [matchedUser];
      }
    } else {
      let fallbackEmail = 'samrathasneem20@gmail.com';
      if (cookieRole === 'admin') {
        fallbackEmail = 'admin@gmail.com';
      } else if (cookieRole === 'writer' || cookieRole === 'writter') {
        fallbackEmail = 'writter@gmail.com';
      }
      const email = (queryEmail || cookieEmail || fallbackEmail).trim().toLowerCase();

      users = await query<any[]>(
        'SELECT id, name, email, role, avatar, bio, writer_name, linkedin_url, created_at FROM users WHERE LOWER(email) = ? LIMIT 1',
        [email]
      );
    }

    if (!users || users.length === 0) {
      return NextResponse.json(
        { success: false, error: 'User account not found.' },
        { status: 404 }
      );
    }

    const u = users[0];
    const nameParts = (u.name || '').trim().split(' ');
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ') || '';

    // Fetch user settings/profile extras
    const settings = await query<any[]>(
      'SELECT bio, writer_name, linkedin_url, avatar, phone, facebook_connected, google_connected, plan_name, plan_status, plan_renewal FROM user_settings WHERE LOWER(user_email) = ? LIMIT 1',
      [u.email.toLowerCase()]
    );

    const s = settings?.[0] || {};
    const effectiveWriterName = u.name || s.writer_name || u.writer_name || 'Writer';
    const effectiveBio = s.bio || u.bio || '';
    const effectiveAvatar = s.avatar || u.avatar || '/images/user-avatar-butterfly.png';

    return NextResponse.json({
      success: true,
      profile: {
        id: u.id,
        firstName,
        lastName,
        fullName: u.name || effectiveWriterName,
        name: u.name || effectiveWriterName,
        email: u.email,
        role: u.role || 'writer',
        avatar: effectiveAvatar,
        bio: effectiveBio,
        writerName: u.name || effectiveWriterName,
        linkedinUrl: (s.linkedin_url && !s.linkedin_url.includes('your-profile') && s.linkedin_url !== 'https://www.linkedin.com/in/fathima-samra')
          ? s.linkedin_url
          : (u.linkedin_url && !u.linkedin_url.includes('your-profile') && u.linkedin_url !== 'https://www.linkedin.com/in/fathima-samra')
          ? u.linkedin_url
          : (u.role === 'writer' ? 'https://www.linkedin.com/in/fathima-samra-8823b634a' : 'https://www.linkedin.com/in/mohamed-azmy-mohamed-akram-240456190'),
        phone: s.phone || '',
        facebookConnected: Boolean(s.facebook_connected),
        googleConnected: s.google_connected !== undefined ? Boolean(s.google_connected) : true,
        planName: s.plan_name || 'United States Today Digital All-Access',
        planStatus: s.plan_status || 'active',
        planRenewal: s.plan_renewal || null,
      },
    });
  } catch (error: any) {
    console.error('Error fetching user profile:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to fetch user profile.' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const {
      currentEmail,
      fullName,
      firstName,
      lastName,
      avatar,
      newEmail,
      email: directEmail,
      bio,
      writerName,
      linkedinUrl,
      phone,
      currentPassword,
      newPassword,
      facebookConnected,
      googleConnected,
    } = body;

    const emailToFind = (currentEmail || directEmail || '').trim().toLowerCase();
    if (!emailToFind) {
      return NextResponse.json(
        { success: false, error: 'Current user email is required.' },
        { status: 400 }
      );
    }

    await ensureWriterQuotaColumns();
    // Verify user exists in MySQL
    const users = await query<any[]>(
      'SELECT id, name, email, password_hash, role, account_status, avatar, bio, writer_name, linkedin_url FROM users WHERE LOWER(email) = ? LIMIT 1',
      [emailToFind]
    );

    if (!users || users.length === 0) {
      return NextResponse.json(
        { success: false, error: 'User account not found.' },
        { status: 404 }
      );
    }

    const user = users[0];
    const cookieStore = await cookies();
    const cookieRole = String(cookieStore.get('user_role')?.value || '').toLowerCase().trim();
    if (cookieRole !== 'admin' && normalizeAccountStatus(user.account_status) === 'blocked') {
      return NextResponse.json(
        { success: false, blocked: true, error: BLOCKED_ACCOUNT_MESSAGE },
        { status: 403 }
      );
    }

    // Handle password change if requested
    if (newPassword) {
      if (!currentPassword) {
        return NextResponse.json(
          { success: false, error: 'Current password is required to set a new password.' },
          { status: 400 }
        );
      }
      if (user.password_hash) {
        const passwordMatches = await bcrypt.compare(String(currentPassword), user.password_hash);
        if (!passwordMatches) {
          return NextResponse.json(
            { success: false, error: 'Current password does not match.' },
            { status: 400 }
          );
        }
      }
      const salt = await bcrypt.genSalt(10);
      const newHash = await bcrypt.hash(String(newPassword), salt);
      await query('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, user.id]);
    }

    // Handle Name update (accept either fullName or firstName/lastName)
    let updatedFullName = user.name;
    if (fullName !== undefined) {
      updatedFullName = String(fullName).trim();
      await query('UPDATE users SET name = ? WHERE id = ?', [updatedFullName, user.id]);
    } else if (firstName !== undefined || lastName !== undefined) {
      const fName = firstName !== undefined ? String(firstName).trim() : user.name.split(' ')[0] || '';
      const lName = lastName !== undefined ? String(lastName).trim() : user.name.split(' ').slice(1).join(' ') || '';
      updatedFullName = `${fName} ${lName}`.trim();
      await query('UPDATE users SET name = ? WHERE id = ?', [updatedFullName, user.id]);
    }

    // Handle Avatar update
    let updatedAvatar = user.avatar;
    if (avatar !== undefined) {
      updatedAvatar = String(avatar).trim();
      await query('UPDATE users SET avatar = ? WHERE id = ?', [updatedAvatar, user.id]);
    }

    // Handle Writer Name update
    let updatedWriterName = user.writer_name || updatedFullName;
    if (writerName !== undefined) {
      updatedWriterName = String(writerName).trim();
      await query('UPDATE users SET writer_name = ? WHERE id = ?', [updatedWriterName, user.id]);
    }

    // Handle Bio update
    let updatedBio = user.bio || '';
    if (bio !== undefined) {
      updatedBio = String(bio).trim();
      await query('UPDATE users SET bio = ? WHERE id = ?', [updatedBio, user.id]);
    }

    // Handle LinkedIn URL update
    let updatedLinkedinUrl = user.linkedin_url || '';
    if (linkedinUrl !== undefined) {
      updatedLinkedinUrl = String(linkedinUrl).trim();
      await query('UPDATE users SET linkedin_url = ? WHERE id = ?', [updatedLinkedinUrl, user.id]);
    }

    // Handle Email update (from newEmail or directEmail)
    const proposedEmail = (newEmail || (directEmail && directEmail !== emailToFind ? directEmail : '')).trim().toLowerCase();
    let targetEmail = user.email;
    if (proposedEmail && proposedEmail !== emailToFind) {
      // Check if new email is already in use
      const existing = await query<any[]>(
        'SELECT id FROM users WHERE LOWER(email) = ? AND id != ? LIMIT 1',
        [proposedEmail, user.id]
      );
      if (existing && existing.length > 0) {
        return NextResponse.json(
          { success: false, error: 'This email address is already in use by another account.' },
          { status: 409 }
        );
      }
      await query('UPDATE users SET email = ? WHERE id = ?', [proposedEmail, user.id]);
      await query('UPDATE user_settings SET user_email = ? WHERE LOWER(user_email) = ?', [proposedEmail, emailToFind]);
      await query('UPDATE user_saved_articles SET user_email = ? WHERE LOWER(user_email) = ?', [proposedEmail, emailToFind]);
      targetEmail = proposedEmail;
    }

    // Update user_settings table
    const existingSettings = await query<any[]>(
      'SELECT id FROM user_settings WHERE LOWER(user_email) = ? LIMIT 1',
      [targetEmail]
    );

    if (existingSettings && existingSettings.length > 0) {
      await query(
        `UPDATE user_settings 
         SET bio = COALESCE(?, bio),
             writer_name = COALESCE(?, writer_name),
             linkedin_url = COALESCE(?, linkedin_url),
             avatar = COALESCE(?, avatar),
             phone = COALESCE(?, phone),
             facebook_connected = COALESCE(?, facebook_connected),
             google_connected = COALESCE(?, google_connected)
         WHERE LOWER(user_email) = ?`,
        [
          bio !== undefined ? updatedBio : null,
          writerName !== undefined ? updatedWriterName : null,
          linkedinUrl !== undefined ? updatedLinkedinUrl : null,
          avatar !== undefined ? updatedAvatar : null,
          phone !== undefined ? phone : null,
          facebookConnected !== undefined ? (facebookConnected ? 1 : 0) : null,
          googleConnected !== undefined ? (googleConnected ? 1 : 0) : null,
          targetEmail,
        ]
      );
    } else {
      await query(
        `INSERT INTO user_settings (user_email, bio, writer_name, linkedin_url, avatar, phone, facebook_connected, google_connected, plan_name, plan_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'United States Today Digital All-Access', 'active')`,
        [
          targetEmail,
          updatedBio,
          updatedWriterName,
          updatedLinkedinUrl,
          updatedAvatar,
          phone || null,
          facebookConnected ? 1 : 0,
          googleConnected !== undefined ? (googleConnected ? 1 : 0) : 1,
        ]
      );
    }

    const response = NextResponse.json({
      success: true,
      message: 'Profile updated successfully.',
      profile: {
        id: user.id,
        fullName: updatedFullName,
        name: updatedFullName,
        email: targetEmail,
        avatar: updatedAvatar,
        bio: updatedBio,
        writerName: updatedWriterName,
        linkedinUrl: updatedLinkedinUrl,
        role: user.role,
      },
    });

    // Update session cookies so user remains seamlessly authenticated
    if (targetEmail !== emailToFind) {
      response.cookies.set('user_email', targetEmail, {
        httpOnly: false,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
      });
    }

    return response;
  } catch (error: any) {
    console.error('Error updating profile:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to update profile.' },
      { status: 500 }
    );
  }
}
