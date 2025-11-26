import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // Create test users
  const hashedPassword = await bcrypt.hash('password123', 10);

  const employer = await prisma.user.upsert({
    where: { email: 'employer@remoteok.in' },
    update: {},
    create: {
      name: 'Test Employer',
      email: 'employer@remoteok.in',
      username: 'employer',
      password: hashedPassword,
      role: 'employer',
      verified: true,
    },
  });

  const candidate = await prisma.user.upsert({
    where: { email: 'candidate@remoteok.in' },
    update: {},
    create: {
      name: 'Test Candidate',
      email: 'candidate@remoteok.in',
      username: 'candidate',
      password: hashedPassword,
      role: 'candidate',
      verified: true,
    },
  });

  console.log('✅ Created test users');

  // Create company
  const company = await prisma.company.upsert({
    where: { userId: employer.id },
    update: {},
    create: {
      userId: employer.id,
      name: 'TechCorp India',
      website: 'https://techcorp.in',
      verified: true,
    },
  });

  console.log('✅ Created company');

  // Create candidate profile
  const candidateProfile = await prisma.candidate.upsert({
    where: { userId: candidate.id },
    update: {},
    create: {
      userId: candidate.id,
      skills: ['JavaScript', 'TypeScript', 'React', 'Node.js', 'PostgreSQL'],
      bio: 'Full-stack developer with 5 years of experience',
      aiSummary: 'Experienced full-stack developer specializing in modern web technologies',
    },
  });

  console.log('✅ Created candidate profile');

  // Create example profile (@aadarsh21)
  const profileUser = await prisma.user.upsert({
    where: { email: 'aadarsh21@remoteok.in' },
    update: {},
    create: {
      name: 'Aadarsh Kumar',
      email: 'aadarsh21@remoteok.in',
      username: 'aadarsh21',
      password: hashedPassword,
      role: 'candidate',
      verified: true,
    },
  });

  const exampleProfile = await prisma.profile.upsert({
    where: { username: 'aadarsh21' },
    update: {},
    create: {
      userId: profileUser.id,
      username: 'aadarsh21',
      displayName: 'Aadarsh Kumar',
      bio: 'Remote worker with 2+ years of experience in full-stack development. Passionate about building scalable applications.',
      location: 'India',
      residency: 'India',
      nationality: 'Indian',
      gender: 'Man',
      skills: ['frontend dev', 'fullstack dev', 'product advisor'],
      languages: ['English', 'Hindi'],
      preferredPayCurrency: 'USD',
      preferredPayMin: 45,
      hourlyPayMin: 30,
      hourlyCurrency: 'USD',
      preferredTimezones: ['0', '+1', '+2', '+3'],
      available: true,
      availableFrom: new Date('2024-01-01'),
      employment: [
        {
          from: 2024,
          to: 2024,
          title: 'full stack',
          company: 'datasense',
          companyUrl: 'https://datasense.com',
        },
      ],
      sideProjects: [
        {
          title: 'RemoteIQ',
          yearFrom: 2024,
          url: 'https://remoteiq.in',
          description: 'Job board for remote workers in India',
        },
      ],
      education: [
        {
          yearFrom: 2020,
          yearTo: 2024,
          school: 'IIT Delhi',
          degree: 'B.Tech in Computer Science',
        },
      ],
      badges: {
        remote_worker: '🌍 Remote Worker',
        early_adopter: '🚀 Early Adopter',
        verified: '✅ Verified',
      },
      github: 'aadarsh21',
      twitter: 'aadarsh21dev',
      website: 'https://aadarsh.dev',
      ideasBugsCount: 14,
      lastSeen: new Date(),
    },
  });

  console.log('✅ Created example profile: @aadarsh21');

  // Create sample jobs
  const jobs = [
    {
      title: 'Senior Full Stack Developer',
      slug: 'senior-full-stack-developer-techcorp',
      description:
        'We are looking for an experienced Full Stack Developer to join our remote team. You will work on building scalable web applications using modern technologies.',
      requirements:
        '5+ years of experience, Strong knowledge of React, Node.js, PostgreSQL, Experience with TypeScript',
      benefits: 'Remote work, Flexible hours, Health insurance, Annual bonus',
      tags: ['JavaScript', 'React', 'Node.js', 'PostgreSQL', 'Remote'],
      salaryMin: 1500000,
      salaryMax: 2500000,
      currency: 'INR',
      location: 'Remote - India',
      remote: true,
      featured: true,
      companyId: company.id,
    },
    {
      title: 'Frontend Developer',
      slug: 'frontend-developer-techcorp',
      description:
        'Join our team as a Frontend Developer and work on exciting projects using React and modern frontend technologies.',
      requirements:
        '3+ years of experience, Expert in React, Good understanding of UI/UX principles',
      benefits: 'Remote work, Learning budget, Team outings',
      tags: ['React', 'JavaScript', 'CSS', 'UI/UX', 'Remote'],
      salaryMin: 800000,
      salaryMax: 1500000,
      currency: 'INR',
      location: 'Remote - India',
      remote: true,
      featured: false,
      companyId: company.id,
    },
    {
      title: 'Backend Engineer',
      slug: 'backend-engineer-techcorp',
      description:
        'We need a skilled Backend Engineer to design and implement robust APIs and database systems.',
      requirements:
        '4+ years of experience, Strong knowledge of Node.js or Python, Experience with PostgreSQL/MongoDB',
      benefits: 'Competitive salary, Remote work, Stock options',
      tags: ['Node.js', 'PostgreSQL', 'API', 'Microservices', 'Remote'],
      salaryMin: 1200000,
      salaryMax: 2000000,
      currency: 'INR',
      location: 'Remote - India',
      remote: true,
      featured: false,
      companyId: company.id,
    },
  ];

  for (const job of jobs) {
    await prisma.job.upsert({
      where: { slug: job.slug },
      update: {},
      create: job,
    });
  }

  console.log('✅ Created sample jobs');

  // Create a sample application
  const job = await prisma.job.findFirst({ where: { slug: 'senior-full-stack-developer-techcorp' } });
  if (job) {
    await prisma.application.upsert({
      where: {
        jobId_candidateId: {
          jobId: job.id,
          candidateId: candidateProfile.id,
        },
      },
      update: {},
      create: {
        jobId: job.id,
        candidateId: candidateProfile.id,
        userId: candidate.id,
        coverLetter: 'I am very interested in this position and believe my skills are a great match.',
        status: 'applied',
      },
    });

    console.log('✅ Created sample application');
  }

  console.log('🎉 Database seed completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
