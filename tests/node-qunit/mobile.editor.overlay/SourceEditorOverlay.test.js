let sandbox, messageStub, getContentStub, previewResolve, sessionStore,
	BlockMessageDetails, EditorGateway, EditorOverlayBase, SourceEditorOverlay;
const
	testUrl = '/w/index.php?title=User:Test',
	jQuery = require( '../utils/jQuery' ),
	sinon = require( 'sinon' ),
	util = require( '../../../resources/mobile.startup/util' ),
	oo = require( '../utils/oo' ),
	dom = require( '../utils/dom' ),
	makeFakeHookRegistry = require( '../utils/makeFakeHookRegistry' ),
	mediaWiki = require( '../utils/mw' ),
	mustache = require( '../utils/mustache' ),
	returnToApp = require( '../../../resources/mobile.returnToApp/returnToApp' ),
	returnToAppConfig = require( '../../../resources/mobile.returnToApp/config.json' );

QUnit.module( 'MobileFrontend mobile.editor.overlay/SourceEditorOverlay', {
	beforeEach: function () {
		sandbox = sinon.createSandbox();
		dom.setUp( sandbox, global );
		jQuery.setUp( sandbox, global );
		mediaWiki.setUp( sandbox, global );
		mustache.setUp( sandbox, global );
		oo.setUp( sandbox, global );
		// mw-node-qunit mocks mw.storage, but not the session variant of it
		sessionStore = {
			get: sandbox.stub().returns( null ),
			set: sandbox.stub(),
			remove: sandbox.stub()
		};
		mw.storage.session = sessionStore;
		global.OO.ui.MultilineTextInputWidget = function () {
			return {
				$element: global.$( '<div>' )
			};
		};

		EditorGateway = require( '../../../resources/mobile.editor.overlay/EditorGateway' );
		EditorOverlayBase = require( '../../../resources/mobile.editor.overlay/EditorOverlayBase' );
		SourceEditorOverlay = require( '../../../resources/mobile.editor.overlay/SourceEditorOverlay' );
		BlockMessageDetails = require( '../../../resources/mobile.editor.overlay/BlockMessageDetails' );

		// prevent event logging requests
		sandbox.stub( SourceEditorOverlay.prototype, 'log' ).returns( util.Deferred().resolve() );

		messageStub = sandbox.stub( BlockMessageDetails.prototype, 'initialize' );
		getContentStub = sandbox.stub( EditorGateway.prototype, 'getContent' );
		sandbox.stub( mw, 'confirmCloseWindow' ).returns( {
			release: function () {}
		} );
		sandbox.stub( window, 'scrollTo' );
		sandbox.stub( mw.util, 'getUrl' ).returns( '/w/index.php?title=User:Test' );
		returnToAppConfig.MFReturnToAppScheme = 'wikipedia';
		sandbox.stub( mw.config, 'get' )
			.withArgs( 'wgPageName' ).returns( 'User:Test' )
			.withArgs( 'wgRelevantPageName' ).returns( 'User:Test' )
			.withArgs( 'wgRevisionId' ).returns( 123 )
			.withArgs( 'wgArticleId' ).returns( 321 )
			.withArgs( 'wgNamespaceNumber' ).returns( 2 )
			.withArgs( 'wgIsMainPage' ).returns( false )
			.withArgs( 'wgFormattedNamespaces' ).returns( { 2: 'User' } )
			.withArgs( 'wgNamespaceIds' ).returns( { user: 2 } )
			.withArgs( 'wgVisualEditorConfig' ).returns( { namespaces: [ 1, 2 ] } );
		const stubTitle = {
			getUrl: function () {
				return '/w/index.php?title=User:Test';
			},
			getPrefixedText: function () {
				return 'User:Test';
			}
		};
		sandbox.stub( mw.Title, 'makeTitle' ).returns( stubTitle );
		sandbox.stub( mw.Title, 'newFromText' ).returns( stubTitle );
		getContentStub.returns( util.Deferred().resolve( {
			text: 'section 0',
			blockinfo: null
		} ) );
		previewResolve = util.Deferred().resolve( { text: '\npreviewtest' } );
		sandbox.stub( EditorGateway.prototype, 'getPreview' )
			.returns( previewResolve );
		this.originalHookFactory = mw.hook;
	},
	afterEach: function () {
		jQuery.tearDown();
		sandbox.restore();
		mw.hook = this.originalHookFactory;
	}
} );

QUnit.test( '#initialize, blocked user', ( assert ) => {
	const dBlockedContent = util.Deferred().resolve( {
			text: 'section 0',
			blockinfo: {
				blockedby: 'Test',
				blockexpiry: 'infinity',
				blockreason: 'Testreason'
			}
		} ),
		done = assert.async();

	sandbox.stub( mw.Api.prototype, 'get' ).returns(
		util.Deferred().resolve( {
			parse: {
				text: 'Testreason'
			}
		} )
	);

	new SourceEditorOverlay( {
		title: 'test.css'
	}, dBlockedContent ).getLoadingPromise().then( () => {}, () => {
		done();
		assert.true(
			messageStub.calledWithMatch( {
				partial: false,
				creator: {
					name: 'Test',
					url: testUrl
				},
				expiry: null,
				duration: null,
				reason: 'Testreason'
			} )
		);
	} );
} );

QUnit.test( '#initialize, with given page and section', ( assert ) => {
	const editorOverlay = new SourceEditorOverlay( {
		title: 'test',
		sectionId: '0'
	} );

	// The gateway is initialized with the correct properties,
	// particularly the correct section ID.
	assert.strictEqual( editorOverlay.gateway.title, 'test' );
	assert.strictEqual( editorOverlay.gateway.oldId, undefined );
	assert.strictEqual( editorOverlay.gateway.sectionId, '0' );

	return editorOverlay.getLoadingPromise().then( () => {
		assert.strictEqual( editorOverlay.$content.val(), 'section 0', 'load correct section' );
	} );
} );

QUnit.test( '#initialize, without a section', ( assert ) => {
	const editorOverlay = new SourceEditorOverlay( {
		title: 'test.css'
	} );

	return getContentStub().then( () => {
		assert.strictEqual( editorOverlay.gateway.title, 'test.css' );
		assert.strictEqual( editorOverlay.gateway.oldId, undefined );
		assert.strictEqual( editorOverlay.gateway.sectionId, undefined );
	} );
} );

QUnit.test( '#preview', ( assert ) => {
	const editorOverlay = new SourceEditorOverlay( {
		title: 'test',
		sectionId: '0'
	} );

	editorOverlay.onStageChanges();

	return previewResolve.then( () => {
		assert.strictEqual( editorOverlay.$preview.text(), '\n\npreviewtest', 'preview loaded correctly' );
	} );
} );

QUnit.test( '#initialize, as anonymous', ( assert ) => {
	const editorOverlay = new SourceEditorOverlay( {
		title: 'Main_page',
		isAnon: true
	} );

	return editorOverlay.getLoadingPromise()
		.then( () => {
			assert.true( editorOverlay.$anonWarning.length > 0, 'Editorwarning (IP will be saved) visible.' );
			assert.true( editorOverlay.$el.find( '.anonymous' ).length > 0, 'Continue login has a second class.' );
			assert.true( editorOverlay.$anonWarning.find( '.description' ).length > 0, 'New treatment group text is shown' );
			assert.strictEqual(
				mw.util.getUrl.getCalls().find(
					( call ) => call.args[ 0 ] === 'Special:UserLogin'
				).args[ 1 ].returntoquery,
				undefined,
				'No returntoquery is added without returnToApp.'
			);
		} );
} );

QUnit.test.each( '#initialize, as anonymous, logs the warning',
	{
		'can edit': { readOnly: false, feature: 'anonwarning' },
		'read-only': { readOnly: true, feature: 'anonwarning-readonly' }
	},
	( assert, { readOnly, feature } ) => {
		const logFeatureUseStub = sandbox.stub( SourceEditorOverlay.prototype, 'logFeatureUse' );
		const editorOverlay = new SourceEditorOverlay( {
			title: 'Main_page',
			isAnon: true,
			readOnly
		} );

		return editorOverlay.getLoadingPromise().then( () => {
			assert.deepEqual(
				logFeatureUseStub.args,
				[ [ { feature, action: 'show' } ] ],
				'Showing the warning is logged.'
			);
			logFeatureUseStub.resetHistory();
			[ '.signup', '.login', '.anonymous' ].forEach( ( selector ) => {
				editorOverlay.$anonWarning.find( selector ).trigger( 'click' );
			} );
			assert.deepEqual(
				logFeatureUseStub.args,
				[
					[ { feature, action: 'signup' } ],
					[ { feature, action: 'login' } ],
					[ { feature, action: 'continue' } ]
				],
				'Each button click is logged.'
			);
		} );
	} );

QUnit.test( '#initialize, as anonymous with returnToApp', ( assert ) => {
	const editorOverlay = new SourceEditorOverlay( {
		title: 'Main_page',
		isAnon: true,
		returnToApp: 'android&x'
	} );

	return editorOverlay.getLoadingPromise()
		.then( () => {
			const findCall = ( page ) => mw.util.getUrl.getCalls().find(
				( call ) => call.args[ 0 ] === page
			);
			assert.strictEqual(
				findCall( 'Special:UserLogin' ).args[ 1 ].returntoquery,
				'returntoapp=android%26x',
				'Login link keeps the app handover, value encoded.'
			);
			assert.strictEqual(
				findCall( 'Special:CreateAccount' ).args[ 1 ].returntoquery,
				'returntoapp=android%26x',
				'Create account link keeps the app handover.'
			);
		} );
} );

QUnit.test( '#initialize, as anonymous with a valueless returnToApp', ( assert ) => {
	const editorOverlay = new SourceEditorOverlay( {
		title: 'Main_page',
		isAnon: true,
		returnToApp: ''
	} );

	return editorOverlay.getLoadingPromise()
		.then( () => {
			assert.strictEqual(
				mw.util.getUrl.getCalls().find(
					( call ) => call.args[ 0 ] === 'Special:UserLogin'
				).args[ 1 ].returntoquery,
				undefined,
				'An empty value is treated as no value at all.'
			);
		} );
} );

QUnit.test( '#initialize, returnToApp needs an app to hand over to', ( assert ) => {
	returnToAppConfig.MFReturnToAppScheme = '';
	const editorOverlay = new SourceEditorOverlay( {
		title: 'Main_page',
		isAnon: true,
		returnToApp: 'android'
	} );

	return editorOverlay.getLoadingPromise()
		.then( () => {
			assert.strictEqual( editorOverlay.options.returnToApp, null,
				'The parameter is dropped when the wiki has no app configured.' );
			assert.strictEqual(
				mw.util.getUrl.getCalls().find(
					( call ) => call.args[ 0 ] === 'Special:UserLogin'
				).args[ 1 ].returntoquery,
				undefined,
				'So nothing downstream acts on it.'
			);
		} );
} );

QUnit.test( '#initialize, as anonymous with appInstallId', ( assert ) => {
	const editorOverlay = new SourceEditorOverlay( {
		title: 'Main_page',
		isAnon: true,
		appInstallId: 'install&1'
	} );

	return editorOverlay.getLoadingPromise()
		.then( () => {
			const findCall = ( page ) => mw.util.getUrl.getCalls().find(
				( call ) => call.args[ 0 ] === page
			);
			assert.strictEqual(
				findCall( 'Special:UserLogin' ).args[ 1 ].returntoquery,
				'appinstallid=install%261',
				'Login link keeps the app install id, value encoded.'
			);
			assert.strictEqual(
				findCall( 'Special:CreateAccount' ).args[ 1 ].returntoquery,
				'appinstallid=install%261',
				'Create account link keeps the app install id.'
			);
		} );
} );

QUnit.test( '#initialize, as anonymous with returnToApp and appInstallId', ( assert ) => {
	const editorOverlay = new SourceEditorOverlay( {
		title: 'Main_page',
		isAnon: true,
		returnToApp: 'android',
		appInstallId: 'install1'
	} );

	return editorOverlay.getLoadingPromise()
		.then( () => {
			assert.strictEqual(
				mw.util.getUrl.getCalls().find(
					( call ) => call.args[ 0 ] === 'Special:UserLogin'
				).args[ 1 ].returntoquery,
				'returntoapp=android&appinstallid=install1',
				'Both parameters are carried, joined into one query.'
			);
		} );
} );

QUnit.test( '#initialize, as anonymous with a valueless appInstallId', ( assert ) => {
	const editorOverlay = new SourceEditorOverlay( {
		title: 'Main_page',
		isAnon: true,
		appInstallId: ''
	} );

	return editorOverlay.getLoadingPromise()
		.then( () => {
			assert.strictEqual(
				mw.util.getUrl.getCalls().find(
					( call ) => call.args[ 0 ] === 'Special:UserLogin'
				).args[ 1 ].returntoquery,
				undefined,
				'An empty value is treated as no value at all.'
			);
		} );
} );

QUnit.test( '#initialize, appInstallId needs no app to hand over to', ( assert ) => {
	returnToAppConfig.MFReturnToAppScheme = '';
	const editorOverlay = new SourceEditorOverlay( {
		title: 'Main_page',
		isAnon: true,
		returnToApp: 'android',
		appInstallId: 'install1'
	} );

	return editorOverlay.getLoadingPromise()
		.then( () => {
			assert.strictEqual(
				mw.util.getUrl.getCalls().find(
					( call ) => call.args[ 0 ] === 'Special:UserLogin'
				).args[ 1 ].returntoquery,
				'appinstallid=install1',
				'The install id is for tracking, so it survives without an app. ' +
					'The dropped handover leaves nothing behind.'
			);
		} );
} );

QUnit.test.each( '#onSaveBegin',
	{
		'returnToApp option set': { returnToAppOption: true, returntoquery: returnToApp.savedQuery() },
		'returnToApp option unset': { returnToAppOption: false, returntoquery: undefined }
	},
	( assert, { returnToAppOption, returntoquery } ) => {
		const editorOverlay = new SourceEditorOverlay( { returnToApp: returnToAppOption, title: 'Main_page' } );
		const saveStub = sandbox.stub( EditorGateway.prototype, 'save' ).returns( util.Deferred().resolve() );

		sandbox.stub( editorOverlay, 'getEditSummary' ).returns( '' );
		// onSaveComplete calls setTimeout to redirect the browser, which isn't
		// needed for this test.
		sandbox.stub( global, 'setTimeout' );
		editorOverlay.onSaveBegin();
		assert.strictEqual( saveStub.callCount, 1, 'EditorGateway.save() is called once.' );
		assert.strictEqual(
			saveStub.getCalls()[0].args[0].returntoquery,
			returntoquery,
			'The returntoquery property is set when needed for returnToApp when appropriate.'
		);
	} );

QUnit.test.each(
	'#onSaveComplete',
	{
		'revision ID only': [ 123, null, false ],
		'revision ID and temp user created': [ 123, null, true ],
		'revision ID and redirect URL': [ 123, 'http://example.test/opaque', false ],
		'revision ID, redirect URL, and temp user created': [ 123, 'http://example.test/opaque', true ]
	},
	( assert, args ) => {
		const editorOverlay = new SourceEditorOverlay( { title: 'Main_page' } );
		const hookListener = sandbox.spy();
		const superStub = sandbox.stub( EditorOverlayBase.prototype, 'onSaveComplete' );

		sandbox.stub( editorOverlay, 'showSaveCompleteMsg' );
		// onSaveComplete calls setTimeout to redirect the browser, which isn't
		// needed for this test.
		sandbox.stub( global, 'setTimeout' );
		mw.hook = makeFakeHookRegistry();
		mw.hook( 'mobileFrontend.sourceEditor.saveComplete' ).add( hookListener );
		editorOverlay.onSaveComplete( ...args );
		assert.true(
			superStub.calledOnceWithExactly( ...args ),
			'The superclass onSaveComplete is called exactly once with the same args.'
		);
		assert.true(
			hookListener.calledOnceWithExactly( ...args ),
			'The mobileFrontend.sourceEditor.saveComplete hook is fired exactly once with the revision ID, redirect URL, and temp account creation flag.'
		);
	} );

QUnit.test( '#handleCaptcha, falls through to super when hook not stopped', ( assert ) => {
	const editorOverlay = new SourceEditorOverlay( { title: 'test', sectionId: '0' } );
	const superStub = sandbox.stub( EditorOverlayBase.prototype, 'handleCaptcha' );
	const details = { type: 'image', mime: 'image/png', id: '123', url: '/captcha' };
	const saveOptions = { summary: 'test' };

	editorOverlay.handleCaptcha( details, saveOptions );

	assert.true( superStub.calledWith( details, saveOptions ), 'calls super.handleCaptcha' );
} );

QUnit.test( '#handleCaptcha, restores default captcha panel DOM when .captcha-word is absent', ( assert ) => {
	// Simulates an extension having blanked the captcha panel at init time
	// (e.g. hCaptcha), then the backend falling back to a standard captcha type.
	const editorOverlay = new SourceEditorOverlay( { title: 'test', sectionId: '0' } );
	sandbox.stub( EditorOverlayBase.prototype, 'handleCaptcha' );

	editorOverlay.$el.find( '.captcha-panel' ).empty();
	assert.strictEqual(
		editorOverlay.$el.find( '.captcha-word' ).length, 0,
		'precondition: .captcha-word is absent before handleCaptcha'
	);

	editorOverlay.handleCaptcha( { type: 'simple', mime: 'text/plain', id: '123', question: '19+3' }, {} );

	assert.strictEqual(
		editorOverlay.$el.find( '.captcha-word' ).length, 1,
		'restores .captcha-word input after handleCaptcha'
	);
} );

QUnit.test( '#handleCaptcha, does not re-render the captcha panel when .captcha-word is already present', ( assert ) => {
	const editorOverlay = new SourceEditorOverlay( { title: 'test', sectionId: '0' } );
	sandbox.stub( EditorOverlayBase.prototype, 'handleCaptcha' );

	const $panel = editorOverlay.$el.find( '.captcha-panel' );
	const originalHtml = $panel.html();

	assert.strictEqual(
		editorOverlay.$el.find( '.captcha-word' ).length, 1,
		'precondition: .captcha-word is present before handleCaptcha'
	);

	editorOverlay.handleCaptcha( { type: 'simple', mime: 'text/plain', id: '123', question: '19+3' }, {} );

	assert.strictEqual(
		$panel.html(), originalHtml,
		'captcha panel HTML is unchanged when .captcha-word was already present'
	);
} );

QUnit.test( '#handleCaptcha, does not fall through to super when hook stopped', ( assert ) => {
	const editorOverlay = new SourceEditorOverlay( { title: 'test', sectionId: '0' } );
	const superStub = sandbox.stub( EditorOverlayBase.prototype, 'handleCaptcha' );
	sandbox.stub( mw, 'hook' ).returns( {
		fire: ( payload ) => {
			payload.stop();
		},
		add: () => {}
	} );

	editorOverlay.handleCaptcha( {}, {} );

	assert.false( superStub.called, 'does not call super.handleCaptcha' );
} );

QUnit.test( '#handleCaptcha, resume updates save options and retries save', ( assert ) => {
	const editorOverlay = new SourceEditorOverlay( { title: 'test', sectionId: '0' } );
	const saveStub = sandbox.stub( editorOverlay.gateway, 'save' ).returns( util.Deferred().promise() );

	let capturedPayload;
	sandbox.stub( mw, 'hook' ).returns( {
		fire: ( payload ) => {
			payload.stop();
			capturedPayload = payload;
		},
		add: () => {}
	} );

	const saveOptions = { summary: 'test' };
	editorOverlay.handleCaptcha( {}, saveOptions );
	capturedPayload.resume( { captchaWord: 'abc' } );

	assert.true( saveStub.calledOnce, 'retried save once' );

	const retriedOptions = saveStub.firstCall.args[ 0 ];
	assert.deepEqual(
		retriedOptions,
		{
			summary: 'test',
			captchaWord: 'abc',
			isRespondingToForcedCaptcha: true,
			editorinterface: 'MobileFrontend-SourceEditor'
		},
		'retried save with updated options'
	);
} );

QUnit.test( '#handleCaptcha, sets solvingAbuseFilterCaptcha flag when hook stopped', ( assert ) => {
	mw.hook = makeFakeHookRegistry();

	const editorOverlay = new SourceEditorOverlay( {
		title: 'test',
		sectionId: '0'
	} );

	const saveStub = sandbox.stub( editorOverlay.gateway, 'save' ).returns( util.Deferred().promise() );

	sandbox.stub( EditorOverlayBase.prototype, 'handleCaptcha' );
	sandbox.stub( mw, 'hook' ).returns( {
		fire: ( payload ) => payload.stop(),
		add: () => {}
	} );

	editorOverlay.handleCaptcha( {}, { summary: 'test' } );

	assert.false(
		saveStub.called,
		'should not retry save when hook stopped without resume'
	);
	assert.true(
		editorOverlay.solvingAbuseFilterCaptcha,
		'solvingAbuseFilterCaptcha should be set when hook stopped'
	);
} );

QUnit.test( '#handleCaptcha, calls afterRender callback when hook sets template', ( assert ) => {
	const editorOverlay = new SourceEditorOverlay( { title: 'test', sectionId: '0' } );
	sandbox.stub( EditorOverlayBase.prototype, 'handleCaptcha' );
	const afterRender = sandbox.spy();

	sandbox.stub( mw, 'hook' ).returns( {
		fire: ( payload ) => {
			payload.stop();
			sandbox.stub( util, 'template' ).returns( { render: () => '<div/>' } );
			payload.setTemplate( 'captcha-panel', '<div/>', {}, afterRender );
		},
		add: () => {}
	} );

	editorOverlay.handleCaptcha( {}, {} );

	assert.true( afterRender.calledOnce, 'afterRender callback called after template render' );
} );

QUnit.test( '#onSaveAbort hides the saving panel and shows the error', ( assert ) => {
	const editorOverlay = new SourceEditorOverlay( { title: 'test', sectionId: '0' } );
	const reportErrorStub = sandbox.stub( EditorOverlayBase.prototype, 'reportError' );
	const showHiddenStub = sandbox.stub( EditorOverlayBase.prototype, 'showHidden' );

	editorOverlay.onSaveAbort( 'Testing error' );

	assert.true( reportErrorStub.calledOnce, 'reportError should be called by onSaveAbort' );
	assert.strictEqual(
		reportErrorStub.firstCall.args[ 0 ],
		'Testing error',
		'reportError call should have been provided the abort error message'
	);
	assert.true( showHiddenStub.calledOnce, 'showHidden should be called by onSaveAbort' );
	assert.strictEqual(
		showHiddenStub.firstCall.args[ 0 ],
		'.save-header, .save-panel',
		'showHidden should show the non-saving state'
	);
} );

QUnit.test( 'When AF filter prevents an edit the UI goes back to the summary screen', ( assert ) => {
	mw.hook = makeFakeHookRegistry();

	const editorOverlay = new SourceEditorOverlay( {
		title: 'test',
		sectionId: '0'
	} );

	editorOverlay.$el.append(
		'<div class="header-action"><button class="save">Save</button></div>' +
		'<div class="header-cancel"><button class="back">Back</button></div>'
	);

	mw.hook( 'mobileFrontend.sourceEditor.handleCaptcha' )
		.add( ( payload ) => payload.stop() );

	const onStageChangesSpy = sandbox.spy( editorOverlay, 'onStageChanges' );
	const showHiddenSpy = sandbox.spy( editorOverlay, 'showHidden' );

	editorOverlay.onSaveFailure( {
		edit: {
			captcha: {
				id: '123',
				type: 'hcaptcha'
			}
		}
	}, {} );

	// Simulate buttons being disabled (as onSaveBegin would have done)
	editorOverlay._setSubmitButtonsDisabledProperty( true );

	assert.true(
		editorOverlay.solvingAbuseFilterCaptcha,
		'solvingAbuseFilterCaptcha should be set after AF captcha'
	);

	// Buttons must remain disabled while the captcha is open
	const areButtonsDisabled = () => editorOverlay.$el
		.find( '.header-action button.save, .header-cancel button.back' )
		.toArray().every( ( btn ) => btn.disabled );

	assert.true(
		areButtonsDisabled(),
		'buttons stay disabled while captcha is pending'
	);

	mw.hook( 'confirmEdit.hCaptcha.challengeClosed' ).fire( {
		sourceInterfaceName: 'mobilefrontendeditor'
	} );

	assert.true(
		onStageChangesSpy.calledOnce,
		'onStageChanges should be called when AF captcha is closed unsolved'
	);
	assert.strictEqual(
		showHiddenSpy.lastCall.args[ 0 ],
		'.save-header, .save-panel, .captcha-panel',
		'showHidden should be called with the captcha panel specified'
	);
	assert.false(
		areButtonsDisabled(),
		'buttons re-enabled after challenge closed'
	);
} );

QUnit.test( 'A retryable save failure re-enables the publish and back buttons', ( assert ) => {
	const editorOverlay = new SourceEditorOverlay( { title: 'test', sectionId: '0' } );
	sandbox.stub( EditorOverlayBase.prototype, 'reportError' );
	sandbox.stub( EditorOverlayBase.prototype, 'showHidden' );

	editorOverlay.$el.append(
		'<div class="header-action"><button class="save submit">Save</button></div>' +
		'<div class="header-cancel"><button class="back">Back</button></div>'
	);

	editorOverlay._setSubmitButtonsDisabledProperty( true );

	editorOverlay.onSaveFailure( {
		edit: {
			code: 'abusefilter-warning',
			warning: 'You tripped a filter',
			result: 'Failure'
		}
	}, {} );

	const buttonsDisabled = editorOverlay.$el
		.find( '.header-action button.save, .header-cancel button.back' )
		.toArray().some( ( btn ) => btn.disabled );

	assert.false(
		buttonsDisabled,
		'publish and back buttons are re-enabled after a retryable (AbuseFilter warn) failure'
	);
} );

QUnit.test( 'A non-retryable save failure keeps submit disabled but re-enables back', ( assert ) => {
	const editorOverlay = new SourceEditorOverlay( { title: 'test', sectionId: '0' } );
	sandbox.stub( EditorOverlayBase.prototype, 'reportError' );
	sandbox.stub( EditorOverlayBase.prototype, 'showHidden' );

	editorOverlay.$el.append(
		'<div class="header-action"><button class="save submit">Save</button></div>' +
		'<div class="header-cancel"><button class="back">Back</button></div>'
	);

	editorOverlay._setSubmitButtonsDisabledProperty( true );

	editorOverlay.onSaveFailure( {
		errors: [ { code: 'abusefilter-disallowed', html: 'Nope' } ]
	}, {} );

	assert.true(
		editorOverlay.$el.find( '.submit' ).prop( 'disabled' ),
		'submit stays disabled for a non-retryable failure'
	);
	assert.false(
		editorOverlay.$el.find( '.back' ).prop( 'disabled' ),
		'back is re-enabled so the user can leave'
	);
} );

QUnit.test( 'Closing a non-AF captcha does not return to the summary screen', ( assert ) => {
	mw.hook = makeFakeHookRegistry();

	const editorOverlay = new SourceEditorOverlay( {
		title: 'test',
		sectionId: '0'
	} );

	const onStageChangesSpy = sandbox.spy( editorOverlay, 'onStageChanges' );

	mw.hook( 'confirmEdit.hCaptcha.challengeClosed' ).fire( {
		sourceInterfaceName: 'mobilefrontendeditor'
	} );

	assert.false(
		onStageChangesSpy.called,
		'onStageChanges should not be called when a non-AF captcha is dismissed'
	);
} );

QUnit.test( 'Challenge closed handler is no-op if challenge closed hook fired before overlay created', ( assert ) => {
	mw.hook = makeFakeHookRegistry();

	const editorOverlay = new SourceEditorOverlay( {
		title: 'test',
		sectionId: '0'
	} );

	return editorOverlay.getLoadingPromise().then( () => {
		// We wouldn't be able to spy on the relevant methods if we fired the hook before
		// creating the object under test, so simulate this by making the $el element undefined
		// once construction finished
		const setSubmitButtonsDisabledPropertyStub = sandbox.stub( editorOverlay, '_setSubmitButtonsDisabledProperty' );
		editorOverlay.$el = undefined;

		mw.hook( 'confirmEdit.hCaptcha.challengeClosed' ).fire( {
			sourceInterfaceName: 'mobilefrontendeditor'
		} );

		assert.false(
			setSubmitButtonsDisabledPropertyStub.called,
			'Challenge close handler should be a no-op if the dismiss occurred before the overlay was open'
		);
	} );
} );

QUnit.test( '#initialize, read-only because the page is protected', ( assert ) => {
	const editorOverlay = new SourceEditorOverlay( {
		title: 'test',
		readOnly: true
	} );

	return editorOverlay.getLoadingPromise().then( () => {
		assert.true( editorOverlay.readOnly, 'The overlay is in read-only mode.' );
		assert.true( editorOverlay.$content.prop( 'readonly' ), 'The textarea cannot be edited.' );
		assert.strictEqual(
			editorOverlay.$el.find( '.continue' ).length,
			0,
			'There is no button to continue to the save screen.'
		);
	} );
} );

QUnit.test( '#initialize, read-only has no editor switcher', ( assert ) => {
	const Page = require( '../../../resources/mobile.startup/Page' );
	sandbox.stub( Page.prototype, 'isVEVisualAvailable' ).returns( true );
	const editorOverlay = new SourceEditorOverlay( {
		title: 'test',
		readOnly: true
	} );

	return editorOverlay.getLoadingPromise().then( () => {
		assert.strictEqual(
			editorOverlay.$el.find( '.switcher-container' ).length,
			0,
			'There is no switcher, as there is nothing to switch to.'
		);
	} );
} );

QUnit.test( '#initialize, as anonymous, read-only because the page is protected', ( assert ) => {
	const editorOverlay = new SourceEditorOverlay( {
		title: 'test',
		isAnon: true,
		readOnly: true
	} );

	return editorOverlay.getLoadingPromise().then( () => {
		const $warning = editorOverlay.$anonWarning;
		assert.true( $warning.hasClass( 'anonwarning--readonly' ), 'The read-only warning is shown.' );
		assert.strictEqual(
			$warning.find( '.readonly-title' ).text(),
			'mobile-frontend-editor-anonwarning-readonly-title',
			'The warning says why the page cannot be edited.'
		);
		assert.strictEqual(
			$warning.find( '.anonymous' ).text().trim(),
			'mobile-frontend-editor-anonwarning-viewsource',
			'The user can view the source instead of editing without logging in.'
		);
		assert.strictEqual(
			$warning.find( '.login' ).text().trim(),
			'mobile-frontend-editor-anonwarning-login-to-edit',
			'The log in button says logging in is needed to edit.'
		);
		assert.strictEqual(
			$warning.find( '.publish-description' ).text(),
			'mobile-frontend-editor-anonwarning-readonly-description',
			'Logging in might not be enough.'
		);
		assert.true( $warning.find( '.signup' ).hasClass( 'cdx-button--weight-quiet' ), 'Creating an account is deprioritized.' );
		assert.strictEqual( $warning.find( '.description' ).length, 0, 'There is no pitch for creating an account.' );
		assert.strictEqual(
			$warning.find( '.anon-msg' ).length,
			0,
			'There is no warning about the IP address, as nothing can be published.'
		);
	} );
} );

QUnit.test( '#initialize, as anonymous, edit notices wait for the warning', ( assert ) => {
	const showEditNoticesSpy = sandbox.spy( SourceEditorOverlay.prototype, 'showEditNotices' );
	const editorOverlay = new SourceEditorOverlay( {
		title: 'test',
		isAnon: true,
		readOnly: true
	} );

	return editorOverlay.getLoadingPromise().then( () => {
		assert.true( showEditNoticesSpy.notCalled, 'No edit notice covers the warning.' );
		editorOverlay.$anonWarning.find( '.anonymous' ).trigger( 'click' );
		assert.true( showEditNoticesSpy.calledOnce, 'Edit notices are shown once the user gets past the warning.' );
		assert.notStrictEqual( editorOverlay.$content.css( 'display' ), 'none', 'The source is shown.' );
	} );
} );

QUnit.test( '#initialize, as anonymous with veaction', ( assert ) => {
	const editorOverlay = new SourceEditorOverlay( {
		title: 'test',
		isAnon: true,
		readOnly: true,
		veaction: 'editsource'
	} );

	return editorOverlay.getLoadingPromise().then( () => {
		assert.strictEqual(
			mw.util.getUrl.getCalls().find(
				( call ) => call.args[ 0 ] === 'Special:UserLogin'
			).args[ 1 ].returntoquery,
			'veaction=editsource',
			'The login link keeps the requested editor.'
		);
	} );
} );

QUnit.test( '#showEditNotices, the permission error is always shown', ( assert ) => {
	// The dialog opens at the end of a chain of promises that the test cannot reach.
	// Wait for the dialog itself instead.
	const shown = util.Deferred();
	const alertStub = sandbox.stub().callsFake( ( $container ) => shown.resolve( $container ) );
	global.OO.ui.alert = alertStub;
	sandbox.stub( mw.loader, 'using' ).returns( util.Deferred().resolve() );
	// An already recorded notice, to show that the suppression does not apply to it
	sandbox.stub( mw.storage, 'get' ).returns( '1' );

	const editorOverlay = new SourceEditorOverlay( {
		title: 'test',
		readOnly: true
	}, util.Deferred().resolve( {
		text: 'section 0',
		notices: {
			'editnotice-0': '<p>seen before</p>',
			'editnotice-notext': '<p>blank</p>',
			talkpagetext: '<p>not an edit notice</p>',
			semiprotectedpagewarning: '<p>only some users can edit</p>',
			'permissions-error': '<p>you cannot edit this page</p>'
		}
	} ) );

	assert.timeout( 5000 );
	return shown.then( ( $container ) => {
		const text = $container.text();
		assert.true( editorOverlay.readOnly, 'The overlay is in read-only mode.' );
		assert.true( alertStub.calledOnce, 'A notice dialog is shown.' );
		assert.true( text.includes( 'you cannot edit this page' ), 'The reason is shown.' );
		assert.false( text.includes( 'seen before' ), 'A recorded edit notice stays hidden.' );
		assert.false( text.includes( 'blank' ), 'The empty notice is filtered out.' );
		assert.false( text.includes( 'not an edit notice' ), 'Other intro messages are filtered out.' );
		assert.false(
			text.includes( 'only some users can edit' ),
			'The protection warning is for users who can edit, so it stays filtered out.'
		);
	} );
} );
