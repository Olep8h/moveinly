import { CONTACT_EMAIL, ICO, OPERATOR } from '../placeholders'
import type { LegalDocument } from '../legalDocument'

// Every statement here is meant to hold for the code as it is (B9, 2026-12-01). When the app
// changes what it stores or sends, this text and `privacy.cs.ts` change in the same commit.
export const privacyEn: LegalDocument = {
  title: 'Privacy policy',
  updated: {
    label: 'Last updated:',
    date: '1 December 2026',
    iso: '2026-12-01',
  },
  intro: [
    'This policy explains what personal data moveinly keeps, why, where and for how long, and what you can do about it. moveinly is a web app for planning how a new home will be furnished.',
  ],
  sections: [
    {
      id: 'who',
      heading: 'Who we are',
      blocks: [
        `moveinly is run by ${OPERATOR}, IČO ${ICO} (“we”). We decide how your data is used: in the words of the GDPR, we are the controller.`,
        `Write to ${CONTACT_EMAIL} about anything in this policy. We answer within one month.`,
      ],
    },
    {
      id: 'summary',
      heading: 'In short',
      blocks: [
        {
          list: [
            'You can take the style quiz without an account. Its answers stay in your browser tab until you sign in from its result.',
            'Your projects live in your account, stored in the EU (Frankfurt, Germany).',
            'We use only the cookies that keep you signed in. No tracking, analytics or advertising cookies.',
            'We do not sell your data and do not show ads.',
            'Some links to shops are partner links: if you buy, the shop may pay us a commission. You pay the same.',
            'You can download all your projects and delete your account on the account page at any time.',
          ],
        },
      ],
    },
    {
      id: 'data',
      heading: 'What we keep and why',
      blocks: [
        'We keep only what the app needs to work. For each kind of data: what it is, why we keep it, and the legal basis under the GDPR.',
        {
          list: [
            'Your account: your e-mail address, the name you give (if any), your password and whether your address is confirmed. The password is kept only as a hash by our sign-in service; we never see it. If you sign in with Google, Google tells us your name and e-mail address. Why: to give you an account. Basis: our contract with you (Art. 6(1)(b) GDPR).',
            'Sign-in sessions: when you sign in, the sign-in service receives your IP address and your browser’s identification (user agent) and keeps them with your session, to keep you signed in and to limit repeated attempts to guess a password. Basis: the contract, and our legitimate interest in keeping accounts safe (Art. 6(1)(f) GDPR).',
            'Your projects: plans, rooms, furniture, the products you add (name, link, shop, price, sizes, notes, whether bought), project names, and the plan images you upload. A plan image may show an address or other details: it is kept for you only. Basis: the contract.',
            'Your taste profile: see the next section. Basis: the contract.',
            'Account settings: the catalogue country you chose (Czechia or Slovakia), and whether you hid the “Getting started” list or have chosen a product from the catalogue. Basis: the contract.',
            'E-mails: we send only the e-mails you need: a code to confirm your address and a code to reset your password. No newsletters, no marketing.',
            'Protection against abuse: Cloudflare Turnstile checks on the sign-in forms that a person, not a bot, is there; we confirm its answer with Cloudflare together with your IP address. We limit how often one IP address can have a shop’s page read and how often one account can search the catalogue. Our hosting keeps short technical logs of requests, which we use only to find faults and abuse. Basis: our legitimate interest in a safe, working service (Art. 6(1)(f) GDPR).',
            'Your country: when you have not chosen a catalogue country, we use the country Cloudflare reports for your connection to pick Czech or Slovak shops. It is not stored.',
            'Shop pages you link to: when you paste a link to a product, our server reads that page to fill in the name, price and sizes. The shop sees a request from our server, not from you; nothing about you is sent with it.',
          ],
        },
        'To create an account you must give an e-mail address; without one you can only take the style quiz. Nothing else is required.',
      ],
    },
    {
      id: 'taste',
      heading: 'Your taste profile',
      blocks: [
        'The style quiz shows eight rounds of room photos, and you pick the ones you like. From your picks our server works out a taste profile: how much each style, colour palette and material appeals to you.',
        'Without an account the quiz runs only in your browser. The answers are kept in that browser tab (session storage) and sent nowhere. They reach an account only if you sign in or create one from the buttons of the quiz result; otherwise they are gone when you close the tab.',
        'In your account we keep your answers and the profile worked out from them. We use them only to show you your style and to order the catalogue for you, so that products whose colours and materials suit you come first. We do not use them for advertising and do not share them.',
        'Working out your taste profile and ordering the catalogue by it is profiling under the GDPR. It has no legal or similarly significant effect: you can pick another sort at any time or delete the profile.',
        `Taking the quiz again replaces your answers. The profile is deleted with your account. To delete only the profile, ask at ${CONTACT_EMAIL}.`,
      ],
    },
    {
      id: 'projects',
      heading: 'Your projects and where they are kept',
      blocks: [
        'Projects are kept in your account, in a database run by Neon in its EU region in Frankfurt, Germany. Plan images are kept in Neon’s file storage in the same region. Every request for them is checked against your account: only you can reach them.',
        'So that the app is fast and works offline, the browser you sign in on keeps copies of your account’s projects and plan images (in its IndexedDB storage) and sends your changes to your account.',
        'Projects made in a browser before you had an account stay only in that browser until you move them into your account.',
      ],
    },
    {
      id: 'signing-out',
      heading: 'Signing out',
      blocks: [
        'When you sign out, the copies of your account’s projects are removed from this browser. Their plan images are removed a little later, by a clean-up the app runs on its own.',
        'If a project has changes your account does not have yet (say you worked offline), we tell you before you sign out. If you sign out anyway, those changes stay in this browser, hidden, and come back only when the same account signs in here again. moveinly does not show them to anyone else.',
        'The same happens when your session ends some other way, for example when you sign out on another device: the next time this browser checks, it removes the copies.',
      ],
    },
    {
      id: 'deleting',
      heading: 'Deleting projects and your account',
      blocks: [
        'A project you delete disappears on each device at its next sync. It stays in our database, hidden, until you delete your account.',
        [
          'You can delete your account on the ',
          { text: 'account page', to: '/account' },
          ' (“Delete my account”). Deleting first brings everything your account has into this browser and checks that nothing exists only here. If a project has changes your account does not have yet, nothing is deleted: we name the project, so that you can download a copy, send it to your account or delete it, and try again.',
        ],
        'Then we delete, in this order: your taste profile, your account settings, all your projects (deleted ones included) and plan images, your account at the sign-in service, and the copies in this browser. If a step fails, the rest waits, and you can try again.',
        'Copies kept by our database provider for recovering from failures may hold deleted data for a short time, until they expire.',
      ],
    },
    {
      id: 'export',
      heading: 'A copy of your data',
      blocks: [
        [
          'On the ',
          { text: 'account page', to: '/account' },
          ', “Download all my projects” gives you one file (JSON) with your account’s e-mail and name, all your projects, your taste profile and your account settings. It leaves out projects you deleted that are still stored, and plan images: each project can be exported on its own, with its plan image, from the projects page; an image larger than 5 MB is left out of that file too.',
        ],
      ],
    },
    {
      id: 'cookies',
      heading: 'Cookies and storage in your browser',
      blocks: [
        'We use only cookies that are strictly necessary: the session cookies of our sign-in service (their names start with “neon-auth”). They are bound to moveinly’s domain, are not sent with requests that other websites start, and keep you signed in. Because they are necessary for a service you ask for, we do not ask for consent to them.',
        'We use no analytics, tracking or advertising cookies, and no tracking pixels.',
        'The app also keeps data in your browser’s own storage. It stays on your device, apart from what is sent to your account as described above:',
        {
          list: [
            'IndexedDB, database “moveinly”: copies of your account’s projects and plan images, and what has been sent to your account.',
            'Local storage, “moveinly:account”: the id, e-mail and name of the account last signed in here, so that you can keep working offline. Removed when you sign out.',
            'Local storage, “moveinly:pending:…”: the last unsaved state of a project when the page closes, so that nothing is lost. Removed once it is saved.',
            'Local storage, “moveinly:getting-started:…”: whether you hid the “Getting started” list, so that it stays hidden offline.',
            'Session storage (this tab only, gone when it closes): “moveinly:pending-taste” (a quiz result taken without an account), “moveinly:move-asked” (that we asked about moving projects into your account), “moveinly:place-product” (a catalogue product on its way to a plan, for ten minutes at most).',
          ],
        },
        'Others may store data in your browser on their own: Cloudflare Turnstile on the sign-in forms (in its own frame), and the partner network and the shop when you follow a partner link (on their own websites). Their privacy policies apply.',
      ],
    },
    {
      id: 'partner-links',
      heading: 'Partner links and shops',
      blocks: [
        'Some links to shops are partner links, marked “Partner link”. They lead through the affiliate network eHUB (ehub.cz) to the shop. If you buy, the shop pays us a commission through eHUB. You pay the same price.',
        'When you follow a partner link, eHUB and the shop learn that you came from moveinly and may set their own cookies to count the sale. We send them nothing about you: not your name, not your e-mail, nothing from your projects. Their websites are governed by their own privacy policies.',
        'Product photos in the catalogue and on your products are shown from the shop’s own address, so your browser loads them from the shop’s servers, which see your IP address, as with any picture on the web.',
        'The price comparison link opens a search for the product’s name on Heureka or Google Shopping. Nothing is sent unless you follow it.',
      ],
    },
    {
      id: 'processors',
      heading: 'Who helps us run moveinly',
      blocks: [
        'These companies process data for us, under contracts that bind them to the GDPR, and only to provide their service to us:',
        {
          list: [
            'Cloudflare: hosts the app (Cloudflare Workers), keeps request logs, protects the sign-in forms with Turnstile, and limits requests.',
            'Neon: the database with your projects, taste profile and settings; the file storage for plan images; the sign-in service with your account and sessions, which also sends the e-mails with codes. Data is stored in Neon’s EU region, Frankfurt, Germany.',
          ],
        },
        'These receive data only when you choose so, and are responsible for it themselves:',
        {
          list: [
            'Google, if you choose “Continue with Google”: it confirms who you are and gives us your name and e-mail address.',
            'eHUB and the shops, when you follow a link to a shop.',
          ],
        },
        'We do not sell personal data and share it with no one else, unless the law requires us to.',
      ],
    },
    {
      id: 'transfers',
      heading: 'Data outside the EU',
      blocks: [
        'Your account, projects and taste profile are stored in the EU. Cloudflare and Neon are based in the United States and may process data outside the EU, for example when Cloudflare’s network answers a request close to you. Where that happens, it is covered by the safeguards the GDPR requires: the EU–U.S. Data Privacy Framework or the European Commission’s standard contractual clauses.',
      ],
    },
    {
      id: 'retention',
      heading: 'How long we keep data',
      blocks: [
        {
          list: [
            'Account, projects, taste profile and settings: while you have the account. They are deleted when you delete it.',
            'Deleted projects: hidden, kept in our database until you delete the account.',
            'A quiz taken without an account: only in your browser tab, until it closes.',
            'Request logs at Cloudflare: a few days.',
            'Copies in your browser: until you sign out or delete the account, or clear your browser’s data.',
          ],
        },
      ],
    },
    {
      id: 'rights',
      heading: 'Your rights',
      blocks: [
        [
          'Under the GDPR you have the right to access your data, to have it corrected or deleted, to restrict its processing, to object to processing based on our legitimate interest, and to receive your data in a portable form. Much of this you can do yourself on the ',
          { text: 'account page', to: '/account' },
          `: download your data or delete your account. For anything else, write to ${CONTACT_EMAIL}.`,
        ],
        'If you think we handle your data unlawfully, you can complain to the Czech data protection authority, Úřad pro ochranu osobních údajů (www.uoou.cz), or to the authority of the EU country where you live.',
        'We make no decisions about you by automated means that have legal or similarly significant effects. Ordering the catalogue by your taste is not such a decision.',
      ],
    },
    {
      id: 'children',
      heading: 'Children',
      blocks: [
        'moveinly is not meant for children. Do not create an account if you are under 15.',
      ],
    },
    {
      id: 'changes',
      heading: 'Changes to this policy',
      blocks: [
        'We update this policy when the app changes how it handles data; the date at the top says when it last changed. If a change matters to you, we tell you in the app or by e-mail before it takes effect.',
      ],
    },
  ],
}
