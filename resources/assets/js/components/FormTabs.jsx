import React from 'react';

const FormTabs = ({ tabs, activeTab, setActiveTab, idPrefix = 'form', ariaLabel = 'Form sections', children }) => (
	<>
		<nav className="mb-6 flex w-full border-b border-gray-200" aria-label={ariaLabel} role="tablist">
			{tabs.map(({ id, label }) => (
				<button
					key={id}
					type="button"
					role="tab"
					id={`${idPrefix}-tab-${id}`}
					aria-controls={`${idPrefix}-panel-${id}`}
					className={`flex-1 cursor-pointer border-b-2 px-3 py-3 text-sm font-medium ${
						activeTab === id
							? 'border-purple-600 text-purple-600'
							: 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700'
					}`}
					aria-selected={activeTab === id}
					onClick={() => setActiveTab(id)}
				>
					{label}
				</button>
			))}
		</nav>
		{children}
	</>
);

const FormTabPanel = ({ tab, active, idPrefix = 'form', children }) => (
	<div
		role="tabpanel"
		id={`${idPrefix}-panel-${tab}`}
		aria-labelledby={`${idPrefix}-tab-${tab}`}
		hidden={!active}
		className={active ? 'space-y-8' : 'hidden'}
	>
		{children}
	</div>
);

export { FormTabPanel };

export default FormTabs;
