import React from 'react';
import { usePage } from '@inertiajs/react';
import FormSection from '../../components/FormSection';
import EmailSlugInput from '../../components/inputs/EmailSlugInput';
import Error from '../../components/inputs/Error';
import Label from '../../components/inputs/Label';
import RadioGroup from '../../components/inputs/RadioGroup';
import TextInput from '../../components/inputs/TextInput';

const MailingListFormDetails = ({ data, setData, errors, activeTab }) => {
	const { props: pageProps } = usePage();
	const listTypes = [
		{
			id: 'public',
			name: 'Public',
			icon: 'envelope-open-text',
			description: (
				<>
					<strong>Best for: </strong> General Enquiries.
					<br />
					<strong>Example: </strong> Director
					<br />
					The general public can send to this address, and all recipients can respond.
				</>
			),
			disabled: false,
		},
		{
			id: 'chat',
			name: 'Chat',
			icon: 'comments',
			description: (
				<>
					<strong>Best for: </strong> Internal communication for teams/groups.
					<br />
					<strong>Example: </strong> Music Team
					<br />
					Recipients are able to reply to all other recipients, and can compose new emails to the group.
				</>
			),
			disabled: false,
		},
		{
			id: 'distribution',
			name: 'Mailout',
			icon: 'paper-plane',
			description: (
				<>
					<strong>Best for: </strong>Notifications, newsletters, reminders, etc.
					<br />
					<strong>Example: </strong> Active Members
					<br />
					Recipients can see the emails and can reply to the sender, but cannot "reply-all".
				</>
			),
			disabled: false,
		},
	];

	return (
		<FormSection title="Mailing List Details" description="Start setting up your mailing list.">
			<div className="sm:col-span-6">
				<Label label="Title" forInput="title" />
				<TextInput
					name="title"
					value={data.title}
					updateFn={value => setData({ ...data, title: value, slug: toSlug(value) })}
					hasErrors={!!errors.title}
					required={activeTab === 'details'}
				/>
				{errors.title && <Error>{errors.title}</Error>}
			</div>
			<div className="sm:col-span-6">
				<Label label="Address" forInput="slug" />
				<EmailSlugInput
					name="slug"
					value={data.slug}
					host={pageProps.tenant.host}
					updateFn={value => setData('slug', value)}
					hasErrors={!!errors.slug}
				/>
				{errors.slug && <Error>{errors.slug}</Error>}
			</div>
			<div className="sm:col-span-6">
				<RadioGroup
					label={<Label label="List Type" />}
					options={listTypes}
					selected={data.list_type}
					setSelected={value => setData('list_type', value)}
					vertical
				/>
				{errors.list_type && <Error>{errors.list_type}</Error>}
			</div>
		</FormSection>
	);
};

function toSlug(title) {
	return title
		.toLowerCase()
		.replace(/[^\w ]+/g, '')
		.replace(/ +/g, '-');
}

export default MailingListFormDetails;
