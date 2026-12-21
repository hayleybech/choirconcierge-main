import React, { useState } from 'react';
import { useForm } from '@inertiajs/react';
import ButtonLink from '../../components/inputs/ButtonLinkV2';
import Button from '../../components/inputs/ButtonV2';
import FormFooter from '../../components/FormFooter';
import Form from '../../components/Form';
import useRoute from '../../hooks/useRoute';
import RiserStackFormDetails from './RiserStackFormDetails';
import RiserStackFormLayout from './RiserStackFormLayout';
import FormTabs, { FormTabPanel } from '../../components/FormTabs';
import { centerDragPreviewOverCursor, getDragCollision } from './riserStackFormUtils';

const tabs = [
	{ id: 'details', label: 'Details' },
	{ id: 'layout', label: 'Layout' },
];

const RiserStackForm = ({ stack, voiceParts, singers, ensembles, roles = [] }) => {
	const { route } = useRoute();
	const [activeTab, setActiveTab] = useState('details');

	const { data, setData, post, put, processing, errors } = useForm({
		title: stack?.title ?? '',
		rows: stack?.rows ?? 4,
		columns: stack?.columns ?? 4,
		front_row_length: stack?.front_row_length ?? 1,
		front_row_on_floor: stack?.front_row_on_floor ?? false,
		singer_positions: stack?.members ?? [],
		ensembles: stack?.ensembles?.map(e => e.id) ?? [],
	});

	function submit(e) {
		e.preventDefault();
		const options = {
			onError: validationErrors =>
				setActiveTab(
					Object.keys(validationErrors).some(field => field === 'title' || field.startsWith('ensembles'))
						? 'details'
						: 'layout'
				),
		};

		stack ? put(route('stacks.update', { stack }), options) : post(route('stacks.store'), options);
	}

	return (
		<Form onSubmit={submit}>
			<FormTabs
				tabs={tabs}
				activeTab={activeTab}
				setActiveTab={setActiveTab}
				idPrefix="riser-stack-form"
				ariaLabel="Riser stack form sections"
			>
				<FormTabPanel tab="details" active={activeTab === 'details'} idPrefix="riser-stack-form">
					<RiserStackFormDetails data={data} setData={setData} errors={errors} ensembles={ensembles} />
				</FormTabPanel>
				<FormTabPanel tab="layout" active={activeTab === 'layout'} idPrefix="riser-stack-form">
					<RiserStackFormLayout
						data={data}
						setData={setData}
						errors={errors}
						singers={singers}
						voiceParts={voiceParts}
						ensembles={ensembles}
						roles={roles}
					/>
				</FormTabPanel>
			</FormTabs>
			<div className="px-3 pb-3">
				<FormFooter>
					<ButtonLink href={stack ? route('stacks.show', { stack }) : route('stacks.index')}>
						Cancel
					</ButtonLink>
					<Button intent="primary" weight="solid" type="submit" className="ml-3" disabled={processing}>
						Save
					</Button>
				</FormFooter>
			</div>
		</Form>
	);
};

export { centerDragPreviewOverCursor, getDragCollision };

export default RiserStackForm;
