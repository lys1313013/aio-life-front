/** 自动生成：运行 scripts/generate-api-contracts.py；ID 为字符串，省略 undefined，保留显式 null。 */
export interface AchievementSeenReq {
  codes: Array<string>;
}

export interface AchievementWearReq {
  worn: boolean;
}

export interface AnniversaryRecordCreateReq {
  isPinned?: null | number;
  title?: null | string;
  targetDate?: null | string;
  type?: null | string;
  remark?: null | string;
  color?: null | string;
  icon?: null | string;
}

export interface AnniversaryRecordUpdateReq {
  isPinned?: number;
  id: string;
  title?: string;
  targetDate?: string;
  type?: string;
  remark?: null | string;
  color?: null | string;
  icon?: null | string;
}

export interface ApiKeyGenerateReq {
  remark: string;
  expireDays?: null | number;
}

export interface ApiKeyUpdateReq {
  remark: string;
}

export interface BVideoCreateReq {
  title?: null | string;
  url?: null | string;
  cover?: null | string;
  durationSeconds?: null | number;
  watchedDurationSeconds?: null | number;
  episodes?: null | number;
  currentEpisode?: null | number;
  status?: 'completed' | 'in_progress' | 'not_started' | 'on_hold' | null;
  notes?: null | string;
  bvid?: null | string;
  aid?: null | string;
  description?: null | string;
  ownerName?: null | string;
  pagesInfo?: null | string;
}

export interface BVideoProgressReq {
  title?: string;
  url?: string;
  cover?: null | string;
  durationSeconds?: number;
  watchedDurationSeconds?: number;
  episodes?: null | number;
  currentEpisode?: null | number;
  status?: 'completed' | 'in_progress' | 'not_started' | 'on_hold';
  notes?: null | string;
  bvid: string;
  aid?: null | string;
  description?: null | string;
  ownerName?: null | string;
  pagesInfo?: null | string;
}

export interface BVideoUpdateReq {
  title?: string;
  url?: string;
  cover?: null | string;
  durationSeconds?: number;
  watchedDurationSeconds?: number;
  episodes?: null | number;
  currentEpisode?: null | number;
  status?: 'completed' | 'in_progress' | 'not_started' | 'on_hold';
  notes?: null | string;
  bvid?: null | string;
  aid?: null | string;
  description?: null | string;
  ownerName?: null | string;
  pagesInfo?: null | string;
}

export interface BankCardCoverEnabledReq {
  isEnabled: number;
}

export interface BankCardCoverTemplateReq {
  name: string;
  bankId: string;
  cardType: string;
  sourceUrl?: null | string;
  isEnabled?: number;
  sortOrder?: number;
  fileId: string;
}

export interface BankCardCoverTemplateUpdateReq {
  name?: string;
  bankId?: string;
  cardType?: string;
  sourceUrl?: null | string;
  isEnabled?: number;
  sortOrder?: number;
  fileId?: string;
}

export interface BankCardFields {
  bankId?: null | string;
  customBankName?: null | string;
  cardName?: null | string;
  alias?: null | string;
  cardType: string;
  cardNo?: null | string;
  branchName?: null | string;
  status: string;
  openedDate?: null | string;
  expiryMonth?: null | string;
  creditLimit?: null | number | string;
  balance?: null | number | string;
  statementDay?: null | number;
  repaymentDay?: null | number;
  coverTemplateId?: null | string;
  coverColor?: null | string;
  coverSourceUrl?: null | string;
  remark?: null | string;
}

export interface BankCardMoveReq {
  id: string;
  targetId: string;
  after: boolean;
}

export interface BankCardReq {
  bankId?: null | string;
  customBankName?: null | string;
  cardName?: null | string;
  alias?: null | string;
  cardType: string;
  cardNo?: null | string;
  branchName?: null | string;
  status: string;
  openedDate?: null | string;
  expiryMonth?: null | string;
  creditLimit?: null | number | string;
  balance?: null | number | string;
  statementDay?: null | number;
  repaymentDay?: null | number;
  coverTemplateId?: null | string;
  coverColor?: null | string;
  coverSourceUrl?: null | string;
  remark?: null | string;
  sortOrder?: number;
  tagIds?: Array<string>;
  coverFileIds?: Array<string>;
}

export interface BankCardTagReq {
  name: string;
  color?: null | string;
  isEnabled: number;
}

export interface BankCardTagUpdateReq {
  name?: string;
  color?: null | string;
  isEnabled?: number;
}

export interface BankCardUpdateReq {
  bankId?: null | string;
  customBankName?: null | string;
  cardName?: null | string;
  alias?: null | string;
  cardType: string;
  cardNo?: null | string;
  branchName?: null | string;
  status: string;
  openedDate?: null | string;
  expiryMonth?: null | string;
  creditLimit?: null | number | string;
  balance?: null | number | string;
  statementDay?: null | number;
  repaymentDay?: null | number;
  coverTemplateId?: null | string;
  coverColor?: null | string;
  coverSourceUrl?: null | string;
  remark?: null | string;
  sortOrder?: number;
  tagIds: Array<string>;
  coverFileIds: Array<string>;
}

export interface BindEmailReq {
  email: string;
  code: string;
  verificationTicket?: null | string;
}

export interface BodyProfileSaveReq {
  version: number;
  heightCm?: null | number | string;
  weightKg?: null | number | string;
  bodyFatPercent?: null | number | string;
  shoulderWidthCm?: null | number | string;
  chestCm?: null | number | string;
  upperArmCm?: null | number | string;
  forearmCm?: null | number | string;
  waistCm?: null | number | string;
  hipCm?: null | number | string;
  thighCm?: null | number | string;
  calfCm?: null | number | string;
  inseamCm?: null | number | string;
  gender?: null | string;
  measurementSide?: null | string;
  armState?: null | string;
  shoeSystem?: null | string;
  topSize?: null | string;
  trousersSize?: null | string;
  shoeSize?: null | string;
}

export interface BrowserExtensionAuthorizeReq {
  codeChallenge: string;
}

export interface BrowserExtensionExchangeReq {
  code: string;
  codeVerifier: string;
}

export interface BrowserExtensionRefreshReq {
  refreshToken: string;
}

export interface CbtiPersonalitySaveReq {
  code?: string;
  name: string;
  motto?: null | string;
  color?: null | string;
  vector: Array<number>;
  description?: null | string;
  strengths?: Array<string> | null;
  weaknesses?: Array<string> | null;
  techStack?: null | string;
  spirit?: null | string;
  isSpecial?: boolean;
}

export interface CbtiTestReq {
  answers?: null | Record<string, unknown>;
  hiddenAnswers?: null | Record<string, unknown>;
}

export interface ChangePasswordReq {
  oldPassword?: null | string;
  newPassword?: null | string;
}

export interface ChangeUsernameReq {
  currentUsername: string;
  newUsername: string;
}

export interface CloseAccountReq {
  confirmation: string;
  password?: null | string;
  loginCode?: null | string;
  wechatScene?: null | string;
  wechatBrowserSecret?: null | string;
}

export interface CommonReq {
  idList: Array<string>;
}

export interface DailyStatusBatchReq {
  startDate: string;
  endDate: string;
  statusText: string;
  stickerKey?: null | string;
}

export interface DailyStatusCreateReq {
  statusDate: string;
  statusText: string;
  stickerKey?: null | string;
}

export interface DailyStatusUpdateReq {
  statusText?: string;
  stickerKey?: null | string;
}

export interface DeviceCreateReq {
  name: string;
  isPinned?: null | number;
  rating?: null | number;
  spec?: null | string;
  type?: null | string;
  status?: null | string;
  remark?: null | string;
  purchaseDate?: null | string;
  purchasePrice?: null | number | string;
  purchasePlace?: null | string;
  fileId?: null | string;
  endDate?: null | string;
}

export interface DeviceUpdateReq {
  name?: string;
  isPinned?: number;
  rating?: number;
  spec?: null | string;
  type?: null | string;
  status?: null | string;
  remark?: null | string;
  purchaseDate?: null | string;
  purchasePrice?: null | number | string;
  purchasePlace?: null | string;
  fileId?: null | string;
  endDate?: null | string;
}

export interface DoubanBookImportItemReq {
  rowNumber?: null | number;
  doubanSubjectId?: null | string;
  title?: null | string;
  author?: null | string;
  publication?: null | string;
  url?: null | string;
  status?: 'completed' | 'in_progress' | 'not_started' | 'on_hold' | null;
  markedDate?: null | string;
  rating?: null | number;
  remark?: null | string;
}

export interface DoubanBookImportReq {
  format?: null | string;
  version?: null | number;
  source?: null | string;
  doubanUserId?: null | string;
  duplicatePolicy?: null | string;
  records?: Array<DoubanBookImportItemReq> | null;
}

export interface DoubanImportMetadataReq {
  format?: null | string;
  version?: null | number;
  source?: null | string;
  doubanUserId?: null | string;
  duplicatePolicy?: null | string;
}

export interface DoubanMovieImportItemReq {
  rowNumber?: null | number;
  doubanSubjectId?: null | string;
  title?: null | string;
  type?: null | string;
  director?: null | string;
  url?: null | string;
  status?: 'completed' | 'in_progress' | 'not_started' | 'on_hold' | null;
  markedDate?: null | string;
  rating?: null | number;
  remark?: null | string;
}

export interface DoubanMovieImportReq {
  format?: null | string;
  version?: null | number;
  source?: null | string;
  doubanUserId?: null | string;
  duplicatePolicy?: null | string;
  records?: Array<DoubanMovieImportItemReq> | null;
}

export interface EmailBindingCodeReq {
  email: string;
  password?: null | string;
  loginCode?: null | string;
  scene?: null | string;
  browserSecret?: null | string;
  verificationTicket?: null | string;
}

export interface EventRecordCreateReq {
  title?: null | string;
  participants?: null | string;
  eventType?: null | string;
  eventDate?: null | string;
  city?: null | string;
  venue?: null | string;
  ticketPrice?: null | number | string;
  seatInfo?: null | string;
  durationMinutes?: null | number;
  rating?: null | number;
  review?: null | string;
  purchasePlatform?: null | string;
  orderNumber?: null | string;
  fileIds?: Array<string> | null;
}

export interface EventRecordUpdateReq {
  id: string;
  title?: string;
  participants?: null | string;
  eventType?: string;
  eventDate?: string;
  city?: string;
  venue?: string;
  ticketPrice?: number | string;
  seatInfo?: null | string;
  durationMinutes?: null | number;
  rating?: null | number;
  review?: null | string;
  purchasePlatform?: null | string;
  orderNumber?: null | string;
  fileIds?: Array<string>;
}

export interface ExerciseRecordCreateReq {
  exerciseTypeId: string;
  exerciseDate: string;
  exerciseCount?: null | number;
  description?: null | string;
}

export interface ExerciseRecordUpdateReq {
  exerciseTypeId?: string;
  exerciseDate?: string;
  exerciseCount?: number;
  description?: null | string;
}

export interface ExpenseCreateReq {
  deviceId?: null | string;
  newDevice?: DeviceCreateReq | null;
  transactionAmount?: null | number | string;
  refundAmount?: null | number | string;
  alipayRefundIds?: Array<string>;
  bookkeepingAmount: number | string;
  expenseTypeId: string;
  tagIds?: Array<string>;
  payTypeId: string;
  counterparty?: null | string;
  counterpartyAcct?: null | string;
  remark?: null | string;
  expenseDate: string;
  expenseTime?: null | string;
  transactionId?: null | string;
  expenseDesc?: null | string;
  merchantOrderNo?: null | string;
  transactionStatus?: null | string;
}

export interface ExpenseDeviceBindReq {
  deviceId: string;
}

export interface ExpenseTagBatchReq {
  expenseIds: Array<string>;
  tagIds: Array<string>;
  action: string;
}

export interface ExpenseUpdateReq {
  id: string;
  transactionAmount?: null | number | string;
  refundAmount?: null | number | string;
  bookkeepingAmount?: number | string;
  expenseTypeId?: string;
  tagIds?: Array<string>;
  payTypeId?: string;
  counterparty?: null | string;
  counterpartyAcct?: null | string;
  remark?: null | string;
  expenseDate?: string;
  expenseTime?: null | string;
  transactionId?: null | string;
  expenseDesc?: null | string;
  merchantOrderNo?: null | string;
  transactionStatus?: null | string;
}

export interface ExportAuthorizeReq {
  purpose: string;
  datasetKeys?: Array<string> | null;
  jobId?: null | string;
  password: string;
}

export interface ExportCreateReq {
  datasetKeys: Array<string>;
  catalogVersion: string;
}

export interface FeedbackBatchReq {
  idList: Array<string>;
  action: string;
}

export interface FeedbackCommentCreateReq {
  content?: null | string;
  fileIds?: Array<string> | null;
}

export interface FeedbackCreateReq {
  title?: null | string;
  content?: null | string;
  feedbackType?: null | string;
  priority?: null | string;
  fileIds?: Array<string> | null;
}

export interface FeedbackStatusUpdateReq {
  status: string;
}

export interface GoalConditionReq {
  measure?: null | StatisticMeasureReq;
  value: number | string;
}

export interface GoalCreateReq {
  cycleRule?: GoalCycleReq | null;
  progressMode?: null | string;
  viewMeasure?: null | StatisticMeasureReq;
  progressQuery?: null | string;
  progressVariables?: null | string;
  progressVariableBindings?: null | string;
  progressValuePath?: null | string;
  targetOperator?: null | string;
  isPinned?: null | number;
  type?: null | number;
  title?: null | string;
  description?: null | string;
  content?: null | string;
  status?: 'completed' | 'in_progress' | 'not_started' | 'on_hold' | null;
  targetValue?: null | number | string;
  currentValue?: null | number | string;
  year?: null | number;
  month?: null | number;
  day?: null | number;
  parentId?: null | string;
  startDate?: null | string;
  endDate?: null | string;
  tags?: Array<string> | null;
}

export interface GoalCycleReq {
  interval: number;
  scope: string;
  dates: Array<number>;
  excluded: Array<string>;
  mode: string;
  required: number;
  conditions: Array<GoalConditionReq>;
}

export interface GoalEntryReq {
  date: string;
  value: number | string;
}

export interface GoalProgressPreviewReq {
  cycleRule?: GoalCycleReq | null;
  progressMode?: null | string;
  viewMeasure?: null | StatisticMeasureReq;
  progressQuery?: null | string;
  progressVariables?: null | string;
  progressVariableBindings?: null | string;
  progressValuePath?: null | string;
  targetOperator?: null | string;
  isPinned?: null | number;
  type?: null | number;
  title?: null | string;
  description?: null | string;
  content?: null | string;
  status?: 'completed' | 'in_progress' | 'not_started' | 'on_hold' | null;
  targetValue?: null | number | string;
  currentValue?: null | number | string;
  year?: null | number;
  month?: null | number;
  day?: null | number;
  parentId?: null | string;
  startDate?: null | string;
  endDate?: null | string;
  tags?: Array<string> | null;
}

export interface GoalProgressRefreshReq {
  ids: Array<string>;
}

export interface GoalUpdateReq {
  cycleRule?: GoalCycleReq | null;
  progressMode?: string;
  viewMeasure?: null | StatisticMeasureReq;
  progressQuery?: null | string;
  progressVariables?: null | string;
  progressVariableBindings?: null | string;
  progressValuePath?: null | string;
  targetOperator?: string;
  isPinned?: number;
  id: string;
  type?: null | number;
  title?: null | string;
  description?: null | string;
  content?: null | string;
  status?: 'completed' | 'in_progress' | 'not_started' | 'on_hold';
  targetValue?: null | number | string;
  currentValue?: null | number | string;
  year?: null | number;
  month?: null | number;
  day?: null | number;
  parentId?: null | string;
  startDate?: null | string;
  endDate?: null | string;
  tags?: Array<string> | null;
}

export interface HomeCardOrderReq {
  group: string;
  keys: Array<string>;
}

export interface HomeCardToggleReq {
  isEnabled: number;
}

export interface HomePinReq {
  isPinned: number;
}

export interface HomePinnedOrderReq {
  ids: Array<string>;
}

export interface HonorRecordCreateReq {
  title?: null | string;
  description?: null | string;
  honorDate?: null | string;
  issuer?: null | string;
  level?: null | string;
  categoryId?: null | string;
  customCategory?: null | string;
  tags?: Array<string> | null;
  isTop?: null | number;
  isPublic?: null | number;
  sortOrder?: null | number;
  fileIds?: Array<string> | null;
}

export interface HonorRecordUpdateReq {
  id: string;
  title?: string;
  description?: null | string;
  honorDate?: string;
  issuer?: null | string;
  level?: null | string;
  categoryId?: null | string;
  customCategory?: null | string;
  tags?: Array<string>;
  isTop?: number;
  isPublic?: number;
  sortOrder?: number;
  fileIds?: Array<string>;
}

export interface HouseholdCreateReq {
  typeId?: null | string;
  name: string;
  brand?: null | string;
  spec?: null | string;
  color?: null | string;
  purchaseDate?: null | string;
  purchasePrice?: null | number | string;
  purchasePlace?: null | string;
  startDate?: null | string;
  endDate?: null | string;
  expiryDate?: null | string;
  afterOpenMonths?: null | number;
  replacementDays?: null | number;
  location?: null | string;
  status: number;
  remark?: null | string;
  fileId?: null | string;
  quantity?: number;
}

export interface HouseholdItemReq {
  typeId?: null | string;
  name: string;
  brand?: null | string;
  spec?: null | string;
  color?: null | string;
  purchaseDate?: null | string;
  purchasePrice?: null | number | string;
  purchasePlace?: null | string;
  startDate?: null | string;
  endDate?: null | string;
  expiryDate?: null | string;
  afterOpenMonths?: null | number;
  replacementDays?: null | number;
  location?: null | string;
  status: number;
  remark?: null | string;
  fileId?: null | string;
}

export interface IncomeCreateReq {
  grossAmount: number | string;
  incomeDate: string;
  remark?: null | string;
  incomeTypeId: string;
  taxAmount?: null | number | string;
}

export interface IncomeUpdateReq {
  grossAmount?: number | string;
  incomeDate?: string;
  remark?: null | string;
  incomeTypeId?: string;
  taxAmount?: null | number | string;
}

export interface ItemMoveReq {
  id: string;
  targetId?: null | string;
  after: boolean;
  isPinned?: null | number;
}

export interface LifeFootprintBatchItemReq {
  startDate: string;
  endDate: string;
  placeName: string;
  address?: null | string;
  city?: null | string;
  regionCode?: null | string;
  longitude: number | string;
  latitude: number | string;
  coordinateSystem: string;
  providerUid?: null | string;
  remark?: null | string;
  id?: null | string;
}

export interface LifeFootprintBatchSaveReq {
  items: Array<LifeFootprintBatchItemReq>;
  deletedIds?: Array<string>;
}

export interface LifeFootprintSaveReq {
  startDate: string;
  endDate: string;
  placeName: string;
  address?: null | string;
  city?: null | string;
  regionCode?: null | string;
  longitude: number | string;
  latitude: number | string;
  coordinateSystem: string;
  providerUid?: null | string;
  remark?: null | string;
}

export interface LoginReq {
  username?: null | string;
  password?: null | string;
}

export interface MbtiResultSaveReq {
  testId?: null | string;
  mbtiType?: null | string;
  resultsPage?: null | string;
  predictions?: null | unknown;
  traitOrderConscious?: null | unknown;
  traitOrderShadow?: null | unknown;
  matches?: null | unknown;
}

export interface MembershipCreateReq {
  name: string;
  category?: null | string;
  provider?: null | string;
  providerId?: null | string;
  icon?: null | string;
  color?: null | string;
  startDate?: null | string;
  expiryDate?: null | string;
  price?: null | number | string;
  billingCycle?: null | string;
  monthlyAmount?: null | number | string;
  autoRenew?: null | number;
  isPinned?: null | number;
  remark?: null | string;
}

export interface MembershipProviderReq {
  name: string;
  category: string;
  iconKey?: null | string;
  sortOrder?: number;
  isEnabled?: number;
}

export interface MembershipReq {
  id: string;
  name?: string;
  category?: string;
  provider?: null | string;
  providerId?: null | string;
  icon?: null | string;
  color?: null | string;
  startDate?: null | string;
  expiryDate?: null | string;
  price?: null | number | string;
  billingCycle?: string;
  monthlyAmount?: number | string;
  autoRenew?: number;
  isPinned?: number;
  remark?: null | string;
}

export interface MemoCreateReq {
  title?: null | string;
  content?: null | string;
  hiddenContent?: boolean | null;
  favorite?: boolean | null;
}

export interface MemoUpdateReq {
  title?: null | string;
  content?: null | string;
  hiddenContent?: boolean;
  favorite?: boolean;
}

export interface MenuSaveReq {
  parentId?: null | string;
  name?: string;
  path?: string;
  searchKeywords?: Array<string>;
  iconColor?: null | string;
  component?: null | string;
  redirect?: null | string;
  meta?: null | Record<string, unknown>;
  roles?: null | string;
  sortOrder?: number;
  visibleClients?: number;
}

export interface MenuSortUpdateReq {
  sortOrder: number;
}

export interface MenuVisibilityUpdateReq {
  visibleClients: number;
}

export interface MessageCreateReq {
  receiverId?: null | string;
  title?: null | string;
  content?: null | string;
  type: number;
}

export interface MilestoneCreateReq {
  title?: null | string;
  description?: null | string;
  date: string;
  endDate?: null | string;
  type?: null | string;
  tags?: Array<string> | null;
}

export interface MilestoneUpdateReq {
  id: string;
  title?: string;
  description?: null | string;
  date?: string;
  endDate?: null | string;
  type?: string;
  tags?: Array<string> | null;
}

export interface MovieCreateReq {
  title?: null | string;
  type?: null | number;
  director?: null | string;
  url?: null | string;
  fileId?: null | string;
  coverImgUrl?: null | string;
  status?: 'completed' | 'in_progress' | 'not_started' | 'on_hold' | null;
  totalProgress?: null | number;
  currentProgress?: null | number;
  startDate?: null | string;
  finishDate?: null | string;
  rating?: null | number;
  remark?: null | string;
}

export interface MovieReq {
  id: string;
  title?: string;
  type?: number;
  director?: null | string;
  url?: null | string;
  fileId?: null | string;
  coverImgUrl?: null | string;
  status?: 'completed' | 'in_progress' | 'not_started' | 'on_hold';
  totalProgress?: number;
  currentProgress?: number;
  startDate?: null | string;
  finishDate?: null | string;
  rating?: null | number;
  remark?: null | string;
}

export interface NotificationPreferenceUpdateReq {
  items: Array<NotificationPreferenceUpdateReq_Item>;
}

export interface NotificationPreferenceUpdateReq_Item {
  bizType: string;
  channel: string;
  isEnabled: number;
}

export interface OutfitCreateReq {
  name?: null | string;
  scene?: Array<string> | null;
  season?: Array<string> | null;
  displayMode?: string;
  rating?: number;
  remark?: null | string;
  items: Array<OutfitItemReq>;
}

export interface OutfitFields {
  name?: null | string;
  scene?: Array<string> | null;
  season?: Array<string> | null;
  displayMode?: string;
  rating?: number;
  remark?: null | string;
}

export interface OutfitFrameReq {
  zoom: number;
  x: number;
  y: number;
}

export interface OutfitItemReq {
  itemId: string;
  flatLayout: OutfitLayoutReq;
  wearLayout: OutfitLayoutReq;
}

export interface OutfitLayoutReq {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  z: number;
  manual: boolean;
  frame?: null | OutfitFrameReq;
}

export interface OutfitUpdateReq {
  name?: null | string;
  scene?: Array<string> | null;
  season?: Array<string> | null;
  displayMode?: string;
  rating?: number;
  remark?: null | string;
  version: number;
  items?: Array<OutfitItemReq>;
}

export interface PasswordVaultCreateReq {
  title?: null | string;
  website?: null | string;
  category?: null | string;
  username?: null | string;
  password?: null | string;
  salt?: null | string;
  remark?: null | string;
  favorite?: boolean | null;
}

export interface PasswordVaultUpdateReq {
  title?: string;
  website?: null | string;
  category?: null | string;
  username?: null | string;
  password?: string;
  previousPassword?: string;
  salt?: string;
  remark?: null | string;
  previousRemark?: null | string;
  favorite?: boolean;
}

export interface PersonCompanyReq {
  name: string;
  startDate?: null | string;
  endDate?: null | string;
  ongoing: boolean;
}

export interface PersonReq {
  name?: string;
  avatar?: null | string;
  category?: null | string;
  description?: null | string;
  tags?: null | string;
  birthday?: null | string;
  phone?: null | string;
  email?: null | string;
  primarySchool?: null | string;
  juniorHighSchool?: null | string;
  highSchool?: null | string;
  undergraduateSchool?: null | string;
  mastersSchool?: null | string;
  doctoralSchool?: null | string;
  undergraduateSchoolId?: null | string;
  mastersSchoolId?: null | string;
  doctoralSchoolId?: null | string;
  companies?: Array<PersonCompanyReq>;
  socialLinks?: null | string;
  notes?: null | string;
}

export interface QrLoginModels_BrowserRequest {
  id: string;
  browserSecret: string;
}

export interface QrLoginModels_DecisionRequest {
  id: string;
  ticket: string;
  approve: boolean;
}

export interface QrLoginModels_ScanRequest {
  id: string;
  ticket: string;
}

export interface QueryAccessModels_CheckTokenRequest {
  dataset: string;
}

export interface QueryAccessModels_EvaluateRequest {
  token: string;
  dataset: string;
}

export interface QueryAccessModels_IssueRequest {
  appId: string;
}

export interface QuickNavSaveReq {
  items: Array<QuickNavSaveReq_Item>;
}

export interface QuickNavSaveReq_Item {
  menuId: string;
  sortOrder: number;
  isEnabled: number;
}

export interface ReadRecordCreateReq {
  title: string;
  type?: null | number;
  author?: null | string;
  url?: null | string;
  fileId?: null | string;
  coverImgUrl?: null | string;
  status?: 'completed' | 'in_progress' | 'not_started' | 'on_hold' | null;
  totalProgress?: null | number;
  currentProgress?: null | number;
  startDate?: null | string;
  finishDate?: null | string;
  remark?: null | string;
}

export interface ReadRecordReq {
  id: string;
  title?: string;
  type?: number;
  author?: null | string;
  url?: null | string;
  fileId?: null | string;
  coverImgUrl?: null | string;
  status?: 'completed' | 'in_progress' | 'not_started' | 'on_hold';
  totalProgress?: number;
  currentProgress?: number;
  startDate?: null | string;
  finishDate?: null | string;
  remark?: null | string;
}

export interface RegisterReq {
  agreedPolicy: boolean;
  policyVersion: string;
  username?: null | string;
  password?: null | string;
  email?: null | string;
  code?: null | string;
}

export interface RelationshipReq {
  sourcePersonId?: null | string;
  targetPersonId?: null | string;
  relationType?: null | string;
  direction?: null | string;
  description?: null | string;
  tags?: null | string;
}

export interface RelationshipUpdateReq {
  relationType?: string;
  direction?: string;
  description?: null | string;
  tags?: null | string;
}

export interface ResetPasswordReq {
  email?: null | string;
  password?: null | string;
  code?: null | string;
}

export interface ResetSecondaryPasswordReq {
  code: string;
  password: string;
}

export interface SaveSecondaryLockMenusReq {
  menuIds: Array<string>;
  secondaryPassword: string;
}

export interface ScheduledJobUpdateReq {
  scheduleType: string;
  intervalMs?: null | number;
  initialDelayMs?: null | number;
  cron?: null | string;
  isEnabled: number;
  revision: number;
}

export interface SchemaColumnMapping {
  sourceColumn: string;
  targetColumn: string;
}

export interface SchemaRelationCondition {
  side: string;
  column: string;
  operator: string;
  value?: null | string;
}

export interface SchemaRelationSaveReq {
  sourceTable: string;
  targetTable: string;
  relationKey: string;
  displayName: string;
  relationKind: string;
  cardinality: string;
  columnMapping: Array<SchemaColumnMapping>;
  conditions: Array<SchemaRelationCondition>;
  description: string;
}

export interface SecondaryVerifyReq {
  password: string;
  menuPath?: null | string;
}

export interface SendEmailCodeReq {
  email?: null | string;
}

export interface SetSecondaryPasswordReq {
  password: string;
  oldPassword?: null | string;
}

export interface StatisticDefinitionReq {
  code: string;
  name: string;
  source: string;
  dateField: string;
  relations: Array<string>;
  fields: Array<StatisticFieldReq>;
  filters: Array<StatisticFilterReq>;
}

export interface StatisticDraftReq {
  definition: StatisticDefinitionReq;
  revision: number;
}

export interface StatisticFieldReq {
  code: string;
  name: string;
  unit: string;
  filterable: boolean;
  functions: Array<string>;
}

export interface StatisticFilterReq {
  field: string;
  operator: string;
  value: string;
}

export interface StatisticMeasureReq {
  view: string;
  field: string;
  function: string;
  filters: Array<StatisticFilterReq>;
}

export interface StatisticPreviewReq {
  definition: StatisticDefinitionReq;
  query: StatisticQueryReq;
}

export interface StatisticQueryReq {
  measure: StatisticMeasureReq;
  start: string;
  end: string;
  groupBy?: null | string;
  dailyMinimum?: null | number | string;
}

export interface StatisticRevisionReq {
  revision: number;
}

export interface SysDictDataCreateReq {
  dictTypeId: string;
  sortOrder?: null | number;
  dictLabel: string;
  dictValue: string;
  cssClass?: null | string;
  listClass?: null | string;
  isDefault?: null | number;
  isEnabled?: null | number;
  remark?: null | string;
}

export interface SysDictDataUpdateReq {
  dictTypeId?: string;
  sortOrder?: number;
  dictLabel?: string;
  dictValue?: string;
  cssClass?: null | string;
  listClass?: null | string;
  isDefault?: number;
  isEnabled?: number;
  remark?: null | string;
}

export interface SysDictTypeCreateReq {
  dictName?: null | string;
  dictType: string;
  isEnabled?: null | number;
  remark?: null | string;
}

export interface SysDictTypeUpdateReq {
  dictName?: null | string;
  dictType?: string;
  isEnabled?: number;
  remark?: null | string;
}

export interface SystemConfigUpdateReq {
  configValue: null | string;
}

export interface TaskCreateReq {
  projectId?: null | string;
  title: string;
  remark?: null | string;
  status: number;
  priority: number;
  isStarred: number;
  plannedDate?: null | string;
  startTime?: null | string;
  endTime?: null | string;
  dueDate?: null | string;
  coverKey?: null | string;
  steps: Array<TaskStepReq>;
}

export interface TaskDeleteReq {
  version: number;
}

export interface TaskProjectCreateReq {
  name: string;
  icon: string;
  color: string;
  coverKey?: null | string;
}

export interface TaskProjectUpdateReq {
  name: string;
  icon: string;
  color: string;
  coverKey?: null | string;
  version: number;
}

export interface TaskStateReq {
  version: number;
  status?: number;
  isStarred?: number;
  stepId?: string;
  isCompleted?: number;
}

export interface TaskStepReq {
  id?: null | string;
  title: string;
  isCompleted: number;
}

export interface TaskUpdateReq {
  projectId?: null | string;
  title: string;
  remark?: null | string;
  status: number;
  priority: number;
  isStarred: number;
  plannedDate?: null | string;
  startTime?: null | string;
  endTime?: null | string;
  dueDate?: null | string;
  coverKey?: null | string;
  steps: Array<TaskStepReq>;
  version: number;
}

export interface ThoughtSaveReq {
  content: string;
  remark?: null | string;
  isPinned?: null | number;
}

export interface ThoughtUpdateReq {
  content?: string;
  remark?: null | string;
  isPinned?: number;
  hiddenContent?: boolean;
}

export interface TimeRecordDeleteByDateReq {
  date: string;
}

export interface TimeRecordExerciseReq {
  id?: null | string;
  exerciseTypeId: string;
  exerciseCount?: number;
  description?: null | string;
}

export interface TimeRecordSaveReq {
  categoryId?: null | string;
  date?: null | string;
  startMinute: number;
  endMinute: number;
  title?: null | string;
  description?: null | string;
  relateType?: null | number;
  relateId?: null | string;
  exercises?: Array<TimeRecordExerciseReq> | null;
}

export interface TimeRecordUpdateReq {
  categoryId?: null | string;
  date?: string;
  startMinute?: number;
  endMinute?: number;
  title?: null | string;
  description?: null | string;
  relateType?: null | number;
  relateId?: null | string;
  exerciseVersion?: null | string;
  exercises?: Array<TimeRecordExerciseReq> | null;
}

export interface TimeTrackerCategoryAdminCreateReq {
  parentId?: null | string;
  name?: null | string;
  color?: null | string;
  icon?: null | string;
  description?: null | string;
  isTrackTime?: null | number;
  sortOrder?: null | number;
  isEnabled?: null | number;
}

export interface TimeTrackerCategoryAdminMoveReq {
  id: string;
  targetId: string;
  after: boolean;
}

export interface TimeTrackerCategoryAdminUpdateReq {
  parentId?: null | string;
  name?: null | string;
  color?: null | string;
  icon?: null | string;
  description?: null | string;
  isTrackTime?: number;
  sortOrder?: number;
  isEnabled?: number;
}

export interface TimeTrackerCategoryCreateReq {
  parentId?: null | string;
  inheritParent?: boolean | null;
  name?: null | string;
  color?: null | string;
  icon?: null | string;
  description?: null | string;
  isTrackTime?: null | number;
  sortOrder?: null | number;
  isEnabled?: null | number;
  templateId?: null | string;
}

export interface TimeTrackerCategorySortReq {
  id?: null | string;
  templateId?: null | string;
  sortOrder: number;
}

export interface TimeTrackerCategoryUpdateReq {
  id: string;
  parentId?: null | string;
  inheritParent?: boolean;
  name?: null | string;
  color?: null | string;
  icon?: null | string;
  description?: null | string;
  isTrackTime?: number;
  sortOrder?: number;
  isEnabled?: number;
  templateId?: null | string;
}

export interface ToolCallRequest {
  name?: null | string;
  arguments?: null | Record<string, unknown>;
}

export interface UpdateUserReq {
  nickname?: string;
  introduction?: null | string;
  avatarFileId?: null | string;
}

export interface UserCreateReq {
  username?: null | string;
  password: string;
  nickname?: null | string;
  avatarFileId?: null | string;
  email?: null | string;
  role?: null | string;
  introduction?: null | string;
}

export interface UserDictDataAdminCreateReq {
  parentId?: null | string;
  dictType?: null | string;
  sortOrder?: null | number;
  dictLabel?: null | string;
  dictValue?: null | string;
  color?: null | string;
  icon?: null | string;
  extraData?: null | string;
  isDefault?: null | number;
  isEnabled?: null | number;
  isReadonly?: null | number;
  remark?: null | string;
}

export interface UserDictDataAdminUpdateReq {
  parentId?: null | string;
  dictType?: string;
  sortOrder?: number;
  dictLabel?: null | string;
  dictValue?: null | string;
  color?: null | string;
  icon?: null | string;
  extraData?: null | string;
  isDefault?: number;
  isEnabled?: null | number;
  isReadonly?: number;
  remark?: null | string;
}

export interface UserDictDataCreateReq {
  parentId?: null | string;
  templateId?: null | string;
  dictType?: null | string;
  sortOrder?: null | number;
  dictLabel?: null | string;
  dictValue?: null | string;
  color?: null | string;
  icon?: null | string;
  extraData?: null | string;
  isDefault?: null | number;
  isEnabled?: null | number;
  isReadonly?: null | number;
  remark?: null | string;
}

export interface UserDictDataReSortReq {
  dictType?: null | string;
  dragId?: null | string;
  targetId?: null | string;
  position?: null | string;
}

export interface UserDictDataUpdateReq {
  id: string;
  parentId?: null | string;
  templateId?: null | string;
  dictType?: string;
  sortOrder?: number;
  dictLabel?: null | string;
  dictValue?: null | string;
  color?: null | string;
  icon?: null | string;
  extraData?: null | string;
  isDefault?: number;
  isEnabled?: null | number;
  isReadonly?: number;
  remark?: null | string;
}

export interface UserMenuHiddenSaveReq {
  menuIds: Array<string>;
}

export interface UserTagCreateReq {
  name: string;
  color?: null | string;
  icon?: null | string;
  scope: string;
  bizTypes: Array<string>;
  remark?: null | string;
  isEnabled?: number;
}

export interface UserTagOrderReq {
  tagIds: Array<string>;
}

export interface UserTagUpdateReq {
  name?: string;
  color?: null | string;
  icon?: null | string;
  scope?: string;
  bizTypes?: Array<string>;
  remark?: null | string;
  isEnabled?: number;
}

export interface UserThirdPartyAccountCreateReq {
  platform?: null | string;
  platformUsername?: null | string;
  accessToken?: null | string;
  metaFields?: null | string;
}

export interface UserThirdPartyAccountEnabledReq {
  enabled: boolean;
}

export interface UserThirdPartyAccountUpdateReq {
  id: string;
  platform?: string;
  platformUsername?: null | string;
  accessToken?: null | string;
  metaFields?: null | string;
}

export interface UserThirdPartyAccountVerifyReq {
  id?: null | string;
  platform: string;
  platformUsername?: null | string;
  accessToken?: null | string;
}

export interface UserUpdateReq {
  nickname?: string;
  introduction?: null | string;
  avatarFileId?: null | string;
  id: string;
  username?: string;
  email?: null | string;
  role?: string;
}

export interface VaultKeyReq {
  previousKey?: null | string;
  wrappedKey: string;
}

export interface VerifyEmailChangeReq {
  currentCode?: null | string;
  loginCode?: null | string;
  scene?: null | string;
  browserSecret?: null | string;
}

export interface WardrobeCategorySaveReq {
  name: string;
  icon?: null | string;
  parentId?: null | string;
  sortOrder?: number;
}

export interface WardrobeItemSaveReq {
  name?: string;
  isPinned?: number;
  rating?: number;
  status?: string;
  categoryId?: null | string;
  color?: null | string;
  brand?: null | string;
  season?: Array<string> | null;
  purchaseDate?: null | string;
  purchasePrice?: null | number | string;
  fileId?: null | string;
  size?: null | string;
  remark?: null | string;
}

export interface WechatAuthRequests_Bind {
  loginTicket: string;
  password: string;
}

export interface WechatAuthRequests_InitializePassword {
  loginCode: string;
  newPassword: string;
}

export interface WechatAuthRequests_Login {
  loginCode: string;
}

export interface WechatAuthRequests_Register {
  loginTicket: string;
  agreedPolicy: boolean;
  policyVersion: string;
}

export interface WechatBillRuleSaveReq {
  keyword?: null | string;
  goodsKeyword?: null | string;
  transactionTypeKeyword?: null | string;
  expenseTypeId: string;
}

export interface WechatBillRuleUpdateReq {
  keyword?: null | string;
  goodsKeyword?: null | string;
  transactionTypeKeyword?: null | string;
  expenseTypeId?: string;
}

export interface WechatWebLoginController_BrowserRequest {
  scene: string;
  browserSecret: string;
}

export interface WechatWebLoginController_ConfirmRequest {
  scene: string;
  purpose: string;
  loginCode: string;
}

export interface WechatWebLoginController_PasswordRequest {
  scene: string;
  browserSecret: string;
  newPassword: string;
}

export interface WechatWebLoginController_ScanRequest {
  scene: string;
}

export interface WereadConnectionReq {
  apiKey?: null | string;
}

export interface ApiRequests {
  AchievementSeenReq: AchievementSeenReq;
  AchievementWearReq: AchievementWearReq;
  AnniversaryRecordCreateReq: AnniversaryRecordCreateReq;
  AnniversaryRecordUpdateReq: AnniversaryRecordUpdateReq;
  ApiKeyGenerateReq: ApiKeyGenerateReq;
  ApiKeyUpdateReq: ApiKeyUpdateReq;
  BVideoCreateReq: BVideoCreateReq;
  BVideoProgressReq: BVideoProgressReq;
  BVideoUpdateReq: BVideoUpdateReq;
  BankCardCoverEnabledReq: BankCardCoverEnabledReq;
  BankCardCoverTemplateReq: BankCardCoverTemplateReq;
  BankCardCoverTemplateUpdateReq: BankCardCoverTemplateUpdateReq;
  BankCardFields: BankCardFields;
  BankCardMoveReq: BankCardMoveReq;
  BankCardReq: BankCardReq;
  BankCardTagReq: BankCardTagReq;
  BankCardTagUpdateReq: BankCardTagUpdateReq;
  BankCardUpdateReq: BankCardUpdateReq;
  BindEmailReq: BindEmailReq;
  BodyProfileSaveReq: BodyProfileSaveReq;
  BrowserExtensionAuthorizeReq: BrowserExtensionAuthorizeReq;
  BrowserExtensionExchangeReq: BrowserExtensionExchangeReq;
  BrowserExtensionRefreshReq: BrowserExtensionRefreshReq;
  CbtiPersonalitySaveReq: CbtiPersonalitySaveReq;
  CbtiTestReq: CbtiTestReq;
  ChangePasswordReq: ChangePasswordReq;
  ChangeUsernameReq: ChangeUsernameReq;
  CloseAccountReq: CloseAccountReq;
  CommonReq: CommonReq;
  DailyStatusBatchReq: DailyStatusBatchReq;
  DailyStatusCreateReq: DailyStatusCreateReq;
  DailyStatusUpdateReq: DailyStatusUpdateReq;
  DeviceCreateReq: DeviceCreateReq;
  DeviceUpdateReq: DeviceUpdateReq;
  DoubanBookImportItemReq: DoubanBookImportItemReq;
  DoubanBookImportReq: DoubanBookImportReq;
  DoubanImportMetadataReq: DoubanImportMetadataReq;
  DoubanMovieImportItemReq: DoubanMovieImportItemReq;
  DoubanMovieImportReq: DoubanMovieImportReq;
  EmailBindingCodeReq: EmailBindingCodeReq;
  EventRecordCreateReq: EventRecordCreateReq;
  EventRecordUpdateReq: EventRecordUpdateReq;
  ExerciseRecordCreateReq: ExerciseRecordCreateReq;
  ExerciseRecordUpdateReq: ExerciseRecordUpdateReq;
  ExpenseCreateReq: ExpenseCreateReq;
  ExpenseDeviceBindReq: ExpenseDeviceBindReq;
  ExpenseTagBatchReq: ExpenseTagBatchReq;
  ExpenseUpdateReq: ExpenseUpdateReq;
  ExportAuthorizeReq: ExportAuthorizeReq;
  ExportCreateReq: ExportCreateReq;
  FeedbackBatchReq: FeedbackBatchReq;
  FeedbackCommentCreateReq: FeedbackCommentCreateReq;
  FeedbackCreateReq: FeedbackCreateReq;
  FeedbackStatusUpdateReq: FeedbackStatusUpdateReq;
  GoalConditionReq: GoalConditionReq;
  GoalCreateReq: GoalCreateReq;
  GoalCycleReq: GoalCycleReq;
  GoalEntryReq: GoalEntryReq;
  GoalProgressPreviewReq: GoalProgressPreviewReq;
  GoalProgressRefreshReq: GoalProgressRefreshReq;
  GoalUpdateReq: GoalUpdateReq;
  HomeCardOrderReq: HomeCardOrderReq;
  HomeCardToggleReq: HomeCardToggleReq;
  HomePinReq: HomePinReq;
  HomePinnedOrderReq: HomePinnedOrderReq;
  HonorRecordCreateReq: HonorRecordCreateReq;
  HonorRecordUpdateReq: HonorRecordUpdateReq;
  HouseholdCreateReq: HouseholdCreateReq;
  HouseholdItemReq: HouseholdItemReq;
  IncomeCreateReq: IncomeCreateReq;
  IncomeUpdateReq: IncomeUpdateReq;
  ItemMoveReq: ItemMoveReq;
  LifeFootprintBatchItemReq: LifeFootprintBatchItemReq;
  LifeFootprintBatchSaveReq: LifeFootprintBatchSaveReq;
  LifeFootprintSaveReq: LifeFootprintSaveReq;
  LoginReq: LoginReq;
  MbtiResultSaveReq: MbtiResultSaveReq;
  MembershipCreateReq: MembershipCreateReq;
  MembershipProviderReq: MembershipProviderReq;
  MembershipReq: MembershipReq;
  MemoCreateReq: MemoCreateReq;
  MemoUpdateReq: MemoUpdateReq;
  MenuSaveReq: MenuSaveReq;
  MenuSortUpdateReq: MenuSortUpdateReq;
  MenuVisibilityUpdateReq: MenuVisibilityUpdateReq;
  MessageCreateReq: MessageCreateReq;
  MilestoneCreateReq: MilestoneCreateReq;
  MilestoneUpdateReq: MilestoneUpdateReq;
  MovieCreateReq: MovieCreateReq;
  MovieReq: MovieReq;
  NotificationPreferenceUpdateReq: NotificationPreferenceUpdateReq;
  NotificationPreferenceUpdateReq_Item: NotificationPreferenceUpdateReq_Item;
  OutfitCreateReq: OutfitCreateReq;
  OutfitFields: OutfitFields;
  OutfitFrameReq: OutfitFrameReq;
  OutfitItemReq: OutfitItemReq;
  OutfitLayoutReq: OutfitLayoutReq;
  OutfitUpdateReq: OutfitUpdateReq;
  PasswordVaultCreateReq: PasswordVaultCreateReq;
  PasswordVaultUpdateReq: PasswordVaultUpdateReq;
  PersonCompanyReq: PersonCompanyReq;
  PersonReq: PersonReq;
  QrLoginModels_BrowserRequest: QrLoginModels_BrowserRequest;
  QrLoginModels_DecisionRequest: QrLoginModels_DecisionRequest;
  QrLoginModels_ScanRequest: QrLoginModels_ScanRequest;
  QueryAccessModels_CheckTokenRequest: QueryAccessModels_CheckTokenRequest;
  QueryAccessModels_EvaluateRequest: QueryAccessModels_EvaluateRequest;
  QueryAccessModels_IssueRequest: QueryAccessModels_IssueRequest;
  QuickNavSaveReq: QuickNavSaveReq;
  QuickNavSaveReq_Item: QuickNavSaveReq_Item;
  ReadRecordCreateReq: ReadRecordCreateReq;
  ReadRecordReq: ReadRecordReq;
  RegisterReq: RegisterReq;
  RelationshipReq: RelationshipReq;
  RelationshipUpdateReq: RelationshipUpdateReq;
  ResetPasswordReq: ResetPasswordReq;
  ResetSecondaryPasswordReq: ResetSecondaryPasswordReq;
  SaveSecondaryLockMenusReq: SaveSecondaryLockMenusReq;
  ScheduledJobUpdateReq: ScheduledJobUpdateReq;
  SchemaColumnMapping: SchemaColumnMapping;
  SchemaRelationCondition: SchemaRelationCondition;
  SchemaRelationSaveReq: SchemaRelationSaveReq;
  SecondaryVerifyReq: SecondaryVerifyReq;
  SendEmailCodeReq: SendEmailCodeReq;
  SetSecondaryPasswordReq: SetSecondaryPasswordReq;
  StatisticDefinitionReq: StatisticDefinitionReq;
  StatisticDraftReq: StatisticDraftReq;
  StatisticFieldReq: StatisticFieldReq;
  StatisticFilterReq: StatisticFilterReq;
  StatisticMeasureReq: StatisticMeasureReq;
  StatisticPreviewReq: StatisticPreviewReq;
  StatisticQueryReq: StatisticQueryReq;
  StatisticRevisionReq: StatisticRevisionReq;
  SysDictDataCreateReq: SysDictDataCreateReq;
  SysDictDataUpdateReq: SysDictDataUpdateReq;
  SysDictTypeCreateReq: SysDictTypeCreateReq;
  SysDictTypeUpdateReq: SysDictTypeUpdateReq;
  SystemConfigUpdateReq: SystemConfigUpdateReq;
  TaskCreateReq: TaskCreateReq;
  TaskDeleteReq: TaskDeleteReq;
  TaskProjectCreateReq: TaskProjectCreateReq;
  TaskProjectUpdateReq: TaskProjectUpdateReq;
  TaskStateReq: TaskStateReq;
  TaskStepReq: TaskStepReq;
  TaskUpdateReq: TaskUpdateReq;
  ThoughtSaveReq: ThoughtSaveReq;
  ThoughtUpdateReq: ThoughtUpdateReq;
  TimeRecordDeleteByDateReq: TimeRecordDeleteByDateReq;
  TimeRecordExerciseReq: TimeRecordExerciseReq;
  TimeRecordSaveReq: TimeRecordSaveReq;
  TimeRecordUpdateReq: TimeRecordUpdateReq;
  TimeTrackerCategoryAdminCreateReq: TimeTrackerCategoryAdminCreateReq;
  TimeTrackerCategoryAdminMoveReq: TimeTrackerCategoryAdminMoveReq;
  TimeTrackerCategoryAdminUpdateReq: TimeTrackerCategoryAdminUpdateReq;
  TimeTrackerCategoryCreateReq: TimeTrackerCategoryCreateReq;
  TimeTrackerCategorySortReq: TimeTrackerCategorySortReq;
  TimeTrackerCategoryUpdateReq: TimeTrackerCategoryUpdateReq;
  ToolCallRequest: ToolCallRequest;
  UpdateUserReq: UpdateUserReq;
  UserCreateReq: UserCreateReq;
  UserDictDataAdminCreateReq: UserDictDataAdminCreateReq;
  UserDictDataAdminUpdateReq: UserDictDataAdminUpdateReq;
  UserDictDataCreateReq: UserDictDataCreateReq;
  UserDictDataReSortReq: UserDictDataReSortReq;
  UserDictDataUpdateReq: UserDictDataUpdateReq;
  UserMenuHiddenSaveReq: UserMenuHiddenSaveReq;
  UserTagCreateReq: UserTagCreateReq;
  UserTagOrderReq: UserTagOrderReq;
  UserTagUpdateReq: UserTagUpdateReq;
  UserThirdPartyAccountCreateReq: UserThirdPartyAccountCreateReq;
  UserThirdPartyAccountEnabledReq: UserThirdPartyAccountEnabledReq;
  UserThirdPartyAccountUpdateReq: UserThirdPartyAccountUpdateReq;
  UserThirdPartyAccountVerifyReq: UserThirdPartyAccountVerifyReq;
  UserUpdateReq: UserUpdateReq;
  VaultKeyReq: VaultKeyReq;
  VerifyEmailChangeReq: VerifyEmailChangeReq;
  WardrobeCategorySaveReq: WardrobeCategorySaveReq;
  WardrobeItemSaveReq: WardrobeItemSaveReq;
  WechatAuthRequests_Bind: WechatAuthRequests_Bind;
  WechatAuthRequests_InitializePassword: WechatAuthRequests_InitializePassword;
  WechatAuthRequests_Login: WechatAuthRequests_Login;
  WechatAuthRequests_Register: WechatAuthRequests_Register;
  WechatBillRuleSaveReq: WechatBillRuleSaveReq;
  WechatBillRuleUpdateReq: WechatBillRuleUpdateReq;
  WechatWebLoginController_BrowserRequest: WechatWebLoginController_BrowserRequest;
  WechatWebLoginController_ConfirmRequest: WechatWebLoginController_ConfirmRequest;
  WechatWebLoginController_PasswordRequest: WechatWebLoginController_PasswordRequest;
  WechatWebLoginController_ScanRequest: WechatWebLoginController_ScanRequest;
  WereadConnectionReq: WereadConnectionReq;
}

const fields: Record<string, Record<string, null | string>> = {
  AchievementSeenReq: {
    codes: null,
  },
  AchievementWearReq: {
    worn: null,
  },
  AnniversaryRecordCreateReq: {
    isPinned: null,
    title: null,
    targetDate: null,
    type: null,
    remark: null,
    color: null,
    icon: null,
  },
  AnniversaryRecordUpdateReq: {
    isPinned: null,
    id: null,
    title: null,
    targetDate: null,
    type: null,
    remark: null,
    color: null,
    icon: null,
  },
  ApiKeyGenerateReq: {
    remark: null,
    expireDays: null,
  },
  ApiKeyUpdateReq: {
    remark: null,
  },
  BVideoCreateReq: {
    title: null,
    url: null,
    cover: null,
    durationSeconds: null,
    watchedDurationSeconds: null,
    episodes: null,
    currentEpisode: null,
    status: null,
    notes: null,
    bvid: null,
    aid: null,
    description: null,
    ownerName: null,
    pagesInfo: null,
  },
  BVideoProgressReq: {
    title: null,
    url: null,
    cover: null,
    durationSeconds: null,
    watchedDurationSeconds: null,
    episodes: null,
    currentEpisode: null,
    status: null,
    notes: null,
    bvid: null,
    aid: null,
    description: null,
    ownerName: null,
    pagesInfo: null,
  },
  BVideoUpdateReq: {
    title: null,
    url: null,
    cover: null,
    durationSeconds: null,
    watchedDurationSeconds: null,
    episodes: null,
    currentEpisode: null,
    status: null,
    notes: null,
    bvid: null,
    aid: null,
    description: null,
    ownerName: null,
    pagesInfo: null,
  },
  BankCardCoverEnabledReq: {
    isEnabled: null,
  },
  BankCardCoverTemplateReq: {
    name: null,
    bankId: null,
    cardType: null,
    sourceUrl: null,
    isEnabled: null,
    sortOrder: null,
    fileId: null,
  },
  BankCardCoverTemplateUpdateReq: {
    name: null,
    bankId: null,
    cardType: null,
    sourceUrl: null,
    isEnabled: null,
    sortOrder: null,
    fileId: null,
  },
  BankCardFields: {
    bankId: null,
    customBankName: null,
    cardName: null,
    alias: null,
    cardType: null,
    cardNo: null,
    branchName: null,
    status: null,
    openedDate: null,
    expiryMonth: null,
    creditLimit: null,
    balance: null,
    statementDay: null,
    repaymentDay: null,
    coverTemplateId: null,
    coverColor: null,
    coverSourceUrl: null,
    remark: null,
  },
  BankCardMoveReq: {
    id: null,
    targetId: null,
    after: null,
  },
  BankCardReq: {
    bankId: null,
    customBankName: null,
    cardName: null,
    alias: null,
    cardType: null,
    cardNo: null,
    branchName: null,
    status: null,
    openedDate: null,
    expiryMonth: null,
    creditLimit: null,
    balance: null,
    statementDay: null,
    repaymentDay: null,
    coverTemplateId: null,
    coverColor: null,
    coverSourceUrl: null,
    remark: null,
    sortOrder: null,
    tagIds: null,
    coverFileIds: null,
  },
  BankCardTagReq: {
    name: null,
    color: null,
    isEnabled: null,
  },
  BankCardTagUpdateReq: {
    name: null,
    color: null,
    isEnabled: null,
  },
  BankCardUpdateReq: {
    bankId: null,
    customBankName: null,
    cardName: null,
    alias: null,
    cardType: null,
    cardNo: null,
    branchName: null,
    status: null,
    openedDate: null,
    expiryMonth: null,
    creditLimit: null,
    balance: null,
    statementDay: null,
    repaymentDay: null,
    coverTemplateId: null,
    coverColor: null,
    coverSourceUrl: null,
    remark: null,
    sortOrder: null,
    tagIds: null,
    coverFileIds: null,
  },
  BindEmailReq: {
    email: null,
    code: null,
    verificationTicket: null,
  },
  BodyProfileSaveReq: {
    version: null,
    heightCm: null,
    weightKg: null,
    bodyFatPercent: null,
    shoulderWidthCm: null,
    chestCm: null,
    upperArmCm: null,
    forearmCm: null,
    waistCm: null,
    hipCm: null,
    thighCm: null,
    calfCm: null,
    inseamCm: null,
    gender: null,
    measurementSide: null,
    armState: null,
    shoeSystem: null,
    topSize: null,
    trousersSize: null,
    shoeSize: null,
  },
  BrowserExtensionAuthorizeReq: {
    codeChallenge: null,
  },
  BrowserExtensionExchangeReq: {
    code: null,
    codeVerifier: null,
  },
  BrowserExtensionRefreshReq: {
    refreshToken: null,
  },
  CbtiPersonalitySaveReq: {
    code: null,
    name: null,
    motto: null,
    color: null,
    vector: null,
    description: null,
    strengths: null,
    weaknesses: null,
    techStack: null,
    spirit: null,
    isSpecial: null,
  },
  CbtiTestReq: {
    answers: null,
    hiddenAnswers: null,
  },
  ChangePasswordReq: {
    oldPassword: null,
    newPassword: null,
  },
  ChangeUsernameReq: {
    currentUsername: null,
    newUsername: null,
  },
  CloseAccountReq: {
    confirmation: null,
    password: null,
    loginCode: null,
    wechatScene: null,
    wechatBrowserSecret: null,
  },
  CommonReq: {
    idList: null,
  },
  DailyStatusBatchReq: {
    startDate: null,
    endDate: null,
    statusText: null,
    stickerKey: null,
  },
  DailyStatusCreateReq: {
    statusDate: null,
    statusText: null,
    stickerKey: null,
  },
  DailyStatusUpdateReq: {
    statusText: null,
    stickerKey: null,
  },
  DeviceCreateReq: {
    name: null,
    isPinned: null,
    rating: null,
    spec: null,
    type: null,
    status: null,
    remark: null,
    purchaseDate: null,
    purchasePrice: null,
    purchasePlace: null,
    fileId: null,
    endDate: null,
  },
  DeviceUpdateReq: {
    name: null,
    isPinned: null,
    rating: null,
    spec: null,
    type: null,
    status: null,
    remark: null,
    purchaseDate: null,
    purchasePrice: null,
    purchasePlace: null,
    fileId: null,
    endDate: null,
  },
  DoubanBookImportItemReq: {
    rowNumber: null,
    doubanSubjectId: null,
    title: null,
    author: null,
    publication: null,
    url: null,
    status: null,
    markedDate: null,
    rating: null,
    remark: null,
  },
  DoubanBookImportReq: {
    format: null,
    version: null,
    source: null,
    doubanUserId: null,
    duplicatePolicy: null,
    records: 'DoubanBookImportItemReq',
  },
  DoubanImportMetadataReq: {
    format: null,
    version: null,
    source: null,
    doubanUserId: null,
    duplicatePolicy: null,
  },
  DoubanMovieImportItemReq: {
    rowNumber: null,
    doubanSubjectId: null,
    title: null,
    type: null,
    director: null,
    url: null,
    status: null,
    markedDate: null,
    rating: null,
    remark: null,
  },
  DoubanMovieImportReq: {
    format: null,
    version: null,
    source: null,
    doubanUserId: null,
    duplicatePolicy: null,
    records: 'DoubanMovieImportItemReq',
  },
  EmailBindingCodeReq: {
    email: null,
    password: null,
    loginCode: null,
    scene: null,
    browserSecret: null,
    verificationTicket: null,
  },
  EventRecordCreateReq: {
    title: null,
    participants: null,
    eventType: null,
    eventDate: null,
    city: null,
    venue: null,
    ticketPrice: null,
    seatInfo: null,
    durationMinutes: null,
    rating: null,
    review: null,
    purchasePlatform: null,
    orderNumber: null,
    fileIds: null,
  },
  EventRecordUpdateReq: {
    id: null,
    title: null,
    participants: null,
    eventType: null,
    eventDate: null,
    city: null,
    venue: null,
    ticketPrice: null,
    seatInfo: null,
    durationMinutes: null,
    rating: null,
    review: null,
    purchasePlatform: null,
    orderNumber: null,
    fileIds: null,
  },
  ExerciseRecordCreateReq: {
    exerciseTypeId: null,
    exerciseDate: null,
    exerciseCount: null,
    description: null,
  },
  ExerciseRecordUpdateReq: {
    exerciseTypeId: null,
    exerciseDate: null,
    exerciseCount: null,
    description: null,
  },
  ExpenseCreateReq: {
    deviceId: null,
    newDevice: 'DeviceCreateReq',
    transactionAmount: null,
    refundAmount: null,
    alipayRefundIds: null,
    bookkeepingAmount: null,
    expenseTypeId: null,
    tagIds: null,
    payTypeId: null,
    counterparty: null,
    counterpartyAcct: null,
    remark: null,
    expenseDate: null,
    expenseTime: null,
    transactionId: null,
    expenseDesc: null,
    merchantOrderNo: null,
    transactionStatus: null,
  },
  ExpenseDeviceBindReq: {
    deviceId: null,
  },
  ExpenseTagBatchReq: {
    expenseIds: null,
    tagIds: null,
    action: null,
  },
  ExpenseUpdateReq: {
    id: null,
    transactionAmount: null,
    refundAmount: null,
    bookkeepingAmount: null,
    expenseTypeId: null,
    tagIds: null,
    payTypeId: null,
    counterparty: null,
    counterpartyAcct: null,
    remark: null,
    expenseDate: null,
    expenseTime: null,
    transactionId: null,
    expenseDesc: null,
    merchantOrderNo: null,
    transactionStatus: null,
  },
  ExportAuthorizeReq: {
    purpose: null,
    datasetKeys: null,
    jobId: null,
    password: null,
  },
  ExportCreateReq: {
    datasetKeys: null,
    catalogVersion: null,
  },
  FeedbackBatchReq: {
    idList: null,
    action: null,
  },
  FeedbackCommentCreateReq: {
    content: null,
    fileIds: null,
  },
  FeedbackCreateReq: {
    title: null,
    content: null,
    feedbackType: null,
    priority: null,
    fileIds: null,
  },
  FeedbackStatusUpdateReq: {
    status: null,
  },
  GoalConditionReq: {
    measure: 'StatisticMeasureReq',
    value: null,
  },
  GoalCreateReq: {
    cycleRule: 'GoalCycleReq',
    progressMode: null,
    viewMeasure: 'StatisticMeasureReq',
    progressQuery: null,
    progressVariables: null,
    progressVariableBindings: null,
    progressValuePath: null,
    targetOperator: null,
    isPinned: null,
    type: null,
    title: null,
    description: null,
    content: null,
    status: null,
    targetValue: null,
    currentValue: null,
    year: null,
    month: null,
    day: null,
    parentId: null,
    startDate: null,
    endDate: null,
    tags: null,
  },
  GoalCycleReq: {
    interval: null,
    scope: null,
    dates: null,
    excluded: null,
    mode: null,
    required: null,
    conditions: 'GoalConditionReq',
  },
  GoalEntryReq: {
    date: null,
    value: null,
  },
  GoalProgressPreviewReq: {
    cycleRule: 'GoalCycleReq',
    progressMode: null,
    viewMeasure: 'StatisticMeasureReq',
    progressQuery: null,
    progressVariables: null,
    progressVariableBindings: null,
    progressValuePath: null,
    targetOperator: null,
    isPinned: null,
    type: null,
    title: null,
    description: null,
    content: null,
    status: null,
    targetValue: null,
    currentValue: null,
    year: null,
    month: null,
    day: null,
    parentId: null,
    startDate: null,
    endDate: null,
    tags: null,
  },
  GoalProgressRefreshReq: {
    ids: null,
  },
  GoalUpdateReq: {
    cycleRule: 'GoalCycleReq',
    progressMode: null,
    viewMeasure: 'StatisticMeasureReq',
    progressQuery: null,
    progressVariables: null,
    progressVariableBindings: null,
    progressValuePath: null,
    targetOperator: null,
    isPinned: null,
    id: null,
    type: null,
    title: null,
    description: null,
    content: null,
    status: null,
    targetValue: null,
    currentValue: null,
    year: null,
    month: null,
    day: null,
    parentId: null,
    startDate: null,
    endDate: null,
    tags: null,
  },
  HomeCardOrderReq: {
    group: null,
    keys: null,
  },
  HomeCardToggleReq: {
    isEnabled: null,
  },
  HomePinReq: {
    isPinned: null,
  },
  HomePinnedOrderReq: {
    ids: null,
  },
  HonorRecordCreateReq: {
    title: null,
    description: null,
    honorDate: null,
    issuer: null,
    level: null,
    categoryId: null,
    customCategory: null,
    tags: null,
    isTop: null,
    isPublic: null,
    sortOrder: null,
    fileIds: null,
  },
  HonorRecordUpdateReq: {
    id: null,
    title: null,
    description: null,
    honorDate: null,
    issuer: null,
    level: null,
    categoryId: null,
    customCategory: null,
    tags: null,
    isTop: null,
    isPublic: null,
    sortOrder: null,
    fileIds: null,
  },
  HouseholdCreateReq: {
    typeId: null,
    name: null,
    brand: null,
    spec: null,
    color: null,
    purchaseDate: null,
    purchasePrice: null,
    purchasePlace: null,
    startDate: null,
    endDate: null,
    expiryDate: null,
    afterOpenMonths: null,
    replacementDays: null,
    location: null,
    status: null,
    remark: null,
    fileId: null,
    quantity: null,
  },
  HouseholdItemReq: {
    typeId: null,
    name: null,
    brand: null,
    spec: null,
    color: null,
    purchaseDate: null,
    purchasePrice: null,
    purchasePlace: null,
    startDate: null,
    endDate: null,
    expiryDate: null,
    afterOpenMonths: null,
    replacementDays: null,
    location: null,
    status: null,
    remark: null,
    fileId: null,
  },
  IncomeCreateReq: {
    grossAmount: null,
    incomeDate: null,
    remark: null,
    incomeTypeId: null,
    taxAmount: null,
  },
  IncomeUpdateReq: {
    grossAmount: null,
    incomeDate: null,
    remark: null,
    incomeTypeId: null,
    taxAmount: null,
  },
  ItemMoveReq: {
    id: null,
    targetId: null,
    after: null,
    isPinned: null,
  },
  LifeFootprintBatchItemReq: {
    startDate: null,
    endDate: null,
    placeName: null,
    address: null,
    city: null,
    regionCode: null,
    longitude: null,
    latitude: null,
    coordinateSystem: null,
    providerUid: null,
    remark: null,
    id: null,
  },
  LifeFootprintBatchSaveReq: {
    items: 'LifeFootprintBatchItemReq',
    deletedIds: null,
  },
  LifeFootprintSaveReq: {
    startDate: null,
    endDate: null,
    placeName: null,
    address: null,
    city: null,
    regionCode: null,
    longitude: null,
    latitude: null,
    coordinateSystem: null,
    providerUid: null,
    remark: null,
  },
  LoginReq: {
    username: null,
    password: null,
  },
  MbtiResultSaveReq: {
    testId: null,
    mbtiType: null,
    resultsPage: null,
    predictions: null,
    traitOrderConscious: null,
    traitOrderShadow: null,
    matches: null,
  },
  MembershipCreateReq: {
    name: null,
    category: null,
    provider: null,
    providerId: null,
    icon: null,
    color: null,
    startDate: null,
    expiryDate: null,
    price: null,
    billingCycle: null,
    monthlyAmount: null,
    autoRenew: null,
    isPinned: null,
    remark: null,
  },
  MembershipProviderReq: {
    name: null,
    category: null,
    iconKey: null,
    sortOrder: null,
    isEnabled: null,
  },
  MembershipReq: {
    id: null,
    name: null,
    category: null,
    provider: null,
    providerId: null,
    icon: null,
    color: null,
    startDate: null,
    expiryDate: null,
    price: null,
    billingCycle: null,
    monthlyAmount: null,
    autoRenew: null,
    isPinned: null,
    remark: null,
  },
  MemoCreateReq: {
    title: null,
    content: null,
    hiddenContent: null,
    favorite: null,
  },
  MemoUpdateReq: {
    title: null,
    content: null,
    hiddenContent: null,
    favorite: null,
  },
  MenuSaveReq: {
    parentId: null,
    name: null,
    path: null,
    searchKeywords: null,
    iconColor: null,
    component: null,
    redirect: null,
    meta: null,
    roles: null,
    sortOrder: null,
    visibleClients: null,
  },
  MenuSortUpdateReq: {
    sortOrder: null,
  },
  MenuVisibilityUpdateReq: {
    visibleClients: null,
  },
  MessageCreateReq: {
    receiverId: null,
    title: null,
    content: null,
    type: null,
  },
  MilestoneCreateReq: {
    title: null,
    description: null,
    date: null,
    endDate: null,
    type: null,
    tags: null,
  },
  MilestoneUpdateReq: {
    id: null,
    title: null,
    description: null,
    date: null,
    endDate: null,
    type: null,
    tags: null,
  },
  MovieCreateReq: {
    title: null,
    type: null,
    director: null,
    url: null,
    fileId: null,
    coverImgUrl: null,
    status: null,
    totalProgress: null,
    currentProgress: null,
    startDate: null,
    finishDate: null,
    rating: null,
    remark: null,
  },
  MovieReq: {
    id: null,
    title: null,
    type: null,
    director: null,
    url: null,
    fileId: null,
    coverImgUrl: null,
    status: null,
    totalProgress: null,
    currentProgress: null,
    startDate: null,
    finishDate: null,
    rating: null,
    remark: null,
  },
  NotificationPreferenceUpdateReq: {
    items: 'NotificationPreferenceUpdateReq_Item',
  },
  NotificationPreferenceUpdateReq_Item: {
    bizType: null,
    channel: null,
    isEnabled: null,
  },
  OutfitCreateReq: {
    name: null,
    scene: null,
    season: null,
    displayMode: null,
    rating: null,
    remark: null,
    items: 'OutfitItemReq',
  },
  OutfitFields: {
    name: null,
    scene: null,
    season: null,
    displayMode: null,
    rating: null,
    remark: null,
  },
  OutfitFrameReq: {
    zoom: null,
    x: null,
    y: null,
  },
  OutfitItemReq: {
    itemId: null,
    flatLayout: 'OutfitLayoutReq',
    wearLayout: 'OutfitLayoutReq',
  },
  OutfitLayoutReq: {
    x: null,
    y: null,
    w: null,
    h: null,
    r: null,
    z: null,
    manual: null,
    frame: 'OutfitFrameReq',
  },
  OutfitUpdateReq: {
    name: null,
    scene: null,
    season: null,
    displayMode: null,
    rating: null,
    remark: null,
    version: null,
    items: 'OutfitItemReq',
  },
  PasswordVaultCreateReq: {
    title: null,
    website: null,
    category: null,
    username: null,
    password: null,
    salt: null,
    remark: null,
    favorite: null,
  },
  PasswordVaultUpdateReq: {
    title: null,
    website: null,
    category: null,
    username: null,
    password: null,
    previousPassword: null,
    salt: null,
    remark: null,
    previousRemark: null,
    favorite: null,
  },
  PersonCompanyReq: {
    name: null,
    startDate: null,
    endDate: null,
    ongoing: null,
  },
  PersonReq: {
    name: null,
    avatar: null,
    category: null,
    description: null,
    tags: null,
    birthday: null,
    phone: null,
    email: null,
    primarySchool: null,
    juniorHighSchool: null,
    highSchool: null,
    undergraduateSchool: null,
    mastersSchool: null,
    doctoralSchool: null,
    undergraduateSchoolId: null,
    mastersSchoolId: null,
    doctoralSchoolId: null,
    companies: 'PersonCompanyReq',
    socialLinks: null,
    notes: null,
  },
  QrLoginModels_BrowserRequest: {
    id: null,
    browserSecret: null,
  },
  QrLoginModels_DecisionRequest: {
    id: null,
    ticket: null,
    approve: null,
  },
  QrLoginModels_ScanRequest: {
    id: null,
    ticket: null,
  },
  QueryAccessModels_CheckTokenRequest: {
    dataset: null,
  },
  QueryAccessModels_EvaluateRequest: {
    token: null,
    dataset: null,
  },
  QueryAccessModels_IssueRequest: {
    appId: null,
  },
  QuickNavSaveReq: {
    items: 'QuickNavSaveReq_Item',
  },
  QuickNavSaveReq_Item: {
    menuId: null,
    sortOrder: null,
    isEnabled: null,
  },
  ReadRecordCreateReq: {
    title: null,
    type: null,
    author: null,
    url: null,
    fileId: null,
    coverImgUrl: null,
    status: null,
    totalProgress: null,
    currentProgress: null,
    startDate: null,
    finishDate: null,
    remark: null,
  },
  ReadRecordReq: {
    id: null,
    title: null,
    type: null,
    author: null,
    url: null,
    fileId: null,
    coverImgUrl: null,
    status: null,
    totalProgress: null,
    currentProgress: null,
    startDate: null,
    finishDate: null,
    remark: null,
  },
  RegisterReq: {
    agreedPolicy: null,
    policyVersion: null,
    username: null,
    password: null,
    email: null,
    code: null,
  },
  RelationshipReq: {
    sourcePersonId: null,
    targetPersonId: null,
    relationType: null,
    direction: null,
    description: null,
    tags: null,
  },
  RelationshipUpdateReq: {
    relationType: null,
    direction: null,
    description: null,
    tags: null,
  },
  ResetPasswordReq: {
    email: null,
    password: null,
    code: null,
  },
  ResetSecondaryPasswordReq: {
    code: null,
    password: null,
  },
  SaveSecondaryLockMenusReq: {
    menuIds: null,
    secondaryPassword: null,
  },
  ScheduledJobUpdateReq: {
    scheduleType: null,
    intervalMs: null,
    initialDelayMs: null,
    cron: null,
    isEnabled: null,
    revision: null,
  },
  SchemaColumnMapping: {
    sourceColumn: null,
    targetColumn: null,
  },
  SchemaRelationCondition: {
    side: null,
    column: null,
    operator: null,
    value: null,
  },
  SchemaRelationSaveReq: {
    sourceTable: null,
    targetTable: null,
    relationKey: null,
    displayName: null,
    relationKind: null,
    cardinality: null,
    columnMapping: 'SchemaColumnMapping',
    conditions: 'SchemaRelationCondition',
    description: null,
  },
  SecondaryVerifyReq: {
    password: null,
    menuPath: null,
  },
  SendEmailCodeReq: {
    email: null,
  },
  SetSecondaryPasswordReq: {
    password: null,
    oldPassword: null,
  },
  StatisticDefinitionReq: {
    code: null,
    name: null,
    source: null,
    dateField: null,
    relations: null,
    fields: 'StatisticFieldReq',
    filters: 'StatisticFilterReq',
  },
  StatisticDraftReq: {
    definition: 'StatisticDefinitionReq',
    revision: null,
  },
  StatisticFieldReq: {
    code: null,
    name: null,
    unit: null,
    filterable: null,
    functions: null,
  },
  StatisticFilterReq: {
    field: null,
    operator: null,
    value: null,
  },
  StatisticMeasureReq: {
    view: null,
    field: null,
    function: null,
    filters: 'StatisticFilterReq',
  },
  StatisticPreviewReq: {
    definition: 'StatisticDefinitionReq',
    query: 'StatisticQueryReq',
  },
  StatisticQueryReq: {
    measure: 'StatisticMeasureReq',
    start: null,
    end: null,
    groupBy: null,
    dailyMinimum: null,
  },
  StatisticRevisionReq: {
    revision: null,
  },
  SysDictDataCreateReq: {
    dictTypeId: null,
    sortOrder: null,
    dictLabel: null,
    dictValue: null,
    cssClass: null,
    listClass: null,
    isDefault: null,
    isEnabled: null,
    remark: null,
  },
  SysDictDataUpdateReq: {
    dictTypeId: null,
    sortOrder: null,
    dictLabel: null,
    dictValue: null,
    cssClass: null,
    listClass: null,
    isDefault: null,
    isEnabled: null,
    remark: null,
  },
  SysDictTypeCreateReq: {
    dictName: null,
    dictType: null,
    isEnabled: null,
    remark: null,
  },
  SysDictTypeUpdateReq: {
    dictName: null,
    dictType: null,
    isEnabled: null,
    remark: null,
  },
  SystemConfigUpdateReq: {
    configValue: null,
  },
  TaskCreateReq: {
    projectId: null,
    title: null,
    remark: null,
    status: null,
    priority: null,
    isStarred: null,
    plannedDate: null,
    startTime: null,
    endTime: null,
    dueDate: null,
    coverKey: null,
    steps: 'TaskStepReq',
  },
  TaskDeleteReq: {
    version: null,
  },
  TaskProjectCreateReq: {
    name: null,
    icon: null,
    color: null,
    coverKey: null,
  },
  TaskProjectUpdateReq: {
    name: null,
    icon: null,
    color: null,
    coverKey: null,
    version: null,
  },
  TaskStateReq: {
    version: null,
    status: null,
    isStarred: null,
    stepId: null,
    isCompleted: null,
  },
  TaskStepReq: {
    id: null,
    title: null,
    isCompleted: null,
  },
  TaskUpdateReq: {
    projectId: null,
    title: null,
    remark: null,
    status: null,
    priority: null,
    isStarred: null,
    plannedDate: null,
    startTime: null,
    endTime: null,
    dueDate: null,
    coverKey: null,
    steps: 'TaskStepReq',
    version: null,
  },
  ThoughtSaveReq: {
    content: null,
    remark: null,
    isPinned: null,
  },
  ThoughtUpdateReq: {
    content: null,
    remark: null,
    isPinned: null,
    hiddenContent: null,
  },
  TimeRecordDeleteByDateReq: {
    date: null,
  },
  TimeRecordExerciseReq: {
    id: null,
    exerciseTypeId: null,
    exerciseCount: null,
    description: null,
  },
  TimeRecordSaveReq: {
    categoryId: null,
    date: null,
    startMinute: null,
    endMinute: null,
    title: null,
    description: null,
    relateType: null,
    relateId: null,
    exercises: 'TimeRecordExerciseReq',
  },
  TimeRecordUpdateReq: {
    categoryId: null,
    date: null,
    startMinute: null,
    endMinute: null,
    title: null,
    description: null,
    relateType: null,
    relateId: null,
    exerciseVersion: null,
    exercises: 'TimeRecordExerciseReq',
  },
  TimeTrackerCategoryAdminCreateReq: {
    parentId: null,
    name: null,
    color: null,
    icon: null,
    description: null,
    isTrackTime: null,
    sortOrder: null,
    isEnabled: null,
  },
  TimeTrackerCategoryAdminMoveReq: {
    id: null,
    targetId: null,
    after: null,
  },
  TimeTrackerCategoryAdminUpdateReq: {
    parentId: null,
    name: null,
    color: null,
    icon: null,
    description: null,
    isTrackTime: null,
    sortOrder: null,
    isEnabled: null,
  },
  TimeTrackerCategoryCreateReq: {
    parentId: null,
    inheritParent: null,
    name: null,
    color: null,
    icon: null,
    description: null,
    isTrackTime: null,
    sortOrder: null,
    isEnabled: null,
    templateId: null,
  },
  TimeTrackerCategorySortReq: {
    id: null,
    templateId: null,
    sortOrder: null,
  },
  TimeTrackerCategoryUpdateReq: {
    id: null,
    parentId: null,
    inheritParent: null,
    name: null,
    color: null,
    icon: null,
    description: null,
    isTrackTime: null,
    sortOrder: null,
    isEnabled: null,
    templateId: null,
  },
  ToolCallRequest: {
    name: null,
    arguments: null,
  },
  UpdateUserReq: {
    nickname: null,
    introduction: null,
    avatarFileId: null,
  },
  UserCreateReq: {
    username: null,
    password: null,
    nickname: null,
    avatarFileId: null,
    email: null,
    role: null,
    introduction: null,
  },
  UserDictDataAdminCreateReq: {
    parentId: null,
    dictType: null,
    sortOrder: null,
    dictLabel: null,
    dictValue: null,
    color: null,
    icon: null,
    extraData: null,
    isDefault: null,
    isEnabled: null,
    isReadonly: null,
    remark: null,
  },
  UserDictDataAdminUpdateReq: {
    parentId: null,
    dictType: null,
    sortOrder: null,
    dictLabel: null,
    dictValue: null,
    color: null,
    icon: null,
    extraData: null,
    isDefault: null,
    isEnabled: null,
    isReadonly: null,
    remark: null,
  },
  UserDictDataCreateReq: {
    parentId: null,
    templateId: null,
    dictType: null,
    sortOrder: null,
    dictLabel: null,
    dictValue: null,
    color: null,
    icon: null,
    extraData: null,
    isDefault: null,
    isEnabled: null,
    isReadonly: null,
    remark: null,
  },
  UserDictDataReSortReq: {
    dictType: null,
    dragId: null,
    targetId: null,
    position: null,
  },
  UserDictDataUpdateReq: {
    id: null,
    parentId: null,
    templateId: null,
    dictType: null,
    sortOrder: null,
    dictLabel: null,
    dictValue: null,
    color: null,
    icon: null,
    extraData: null,
    isDefault: null,
    isEnabled: null,
    isReadonly: null,
    remark: null,
  },
  UserMenuHiddenSaveReq: {
    menuIds: null,
  },
  UserTagCreateReq: {
    name: null,
    color: null,
    icon: null,
    scope: null,
    bizTypes: null,
    remark: null,
    isEnabled: null,
  },
  UserTagOrderReq: {
    tagIds: null,
  },
  UserTagUpdateReq: {
    name: null,
    color: null,
    icon: null,
    scope: null,
    bizTypes: null,
    remark: null,
    isEnabled: null,
  },
  UserThirdPartyAccountCreateReq: {
    platform: null,
    platformUsername: null,
    accessToken: null,
    metaFields: null,
  },
  UserThirdPartyAccountEnabledReq: {
    enabled: null,
  },
  UserThirdPartyAccountUpdateReq: {
    id: null,
    platform: null,
    platformUsername: null,
    accessToken: null,
    metaFields: null,
  },
  UserThirdPartyAccountVerifyReq: {
    id: null,
    platform: null,
    platformUsername: null,
    accessToken: null,
  },
  UserUpdateReq: {
    nickname: null,
    introduction: null,
    avatarFileId: null,
    id: null,
    username: null,
    email: null,
    role: null,
  },
  VaultKeyReq: {
    previousKey: null,
    wrappedKey: null,
  },
  VerifyEmailChangeReq: {
    currentCode: null,
    loginCode: null,
    scene: null,
    browserSecret: null,
  },
  WardrobeCategorySaveReq: {
    name: null,
    icon: null,
    parentId: null,
    sortOrder: null,
  },
  WardrobeItemSaveReq: {
    name: null,
    isPinned: null,
    rating: null,
    status: null,
    categoryId: null,
    color: null,
    brand: null,
    season: null,
    purchaseDate: null,
    purchasePrice: null,
    fileId: null,
    size: null,
    remark: null,
  },
  WechatAuthRequests_Bind: {
    loginTicket: null,
    password: null,
  },
  WechatAuthRequests_InitializePassword: {
    loginCode: null,
    newPassword: null,
  },
  WechatAuthRequests_Login: {
    loginCode: null,
  },
  WechatAuthRequests_Register: {
    loginTicket: null,
    agreedPolicy: null,
    policyVersion: null,
  },
  WechatBillRuleSaveReq: {
    keyword: null,
    goodsKeyword: null,
    transactionTypeKeyword: null,
    expenseTypeId: null,
  },
  WechatBillRuleUpdateReq: {
    keyword: null,
    goodsKeyword: null,
    transactionTypeKeyword: null,
    expenseTypeId: null,
  },
  WechatWebLoginController_BrowserRequest: {
    scene: null,
    browserSecret: null,
  },
  WechatWebLoginController_ConfirmRequest: {
    scene: null,
    purpose: null,
    loginCode: null,
  },
  WechatWebLoginController_PasswordRequest: {
    scene: null,
    browserSecret: null,
    newPassword: null,
  },
  WechatWebLoginController_ScanRequest: {
    scene: null,
  },
  WereadConnectionReq: {
    apiKey: null,
  },
};

/** 在发送点选择允许的字段，防止列表记录、审计字段和客户端派生字段被整对象回传。 */
export function pickPayload<K extends keyof ApiRequests>(
  name: K,
  value: unknown,
): ApiRequests[K] {
  const input = (value ?? {}) as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(fields[name] ?? {})) {
    if (!Object.hasOwn(input, key) || input[key] === undefined) continue;
    const item = input[key];
    result[key] =
      nested && item !== null
        ? Array.isArray(item)
          ? item.map((entry) =>
              entry == null ? null : pickPayload(nested as K, entry),
            )
          : pickPayload(nested as K, item)
        : item;
  }
  return result as unknown as ApiRequests[K];
}

export function pickPayloadList<K extends keyof ApiRequests>(
  name: K,
  values: unknown[],
): ApiRequests[K][] {
  return values.map((value) => pickPayload(name, value));
}

function sameJsonValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (
    a === null ||
    b === null ||
    typeof a !== 'object' ||
    typeof b !== 'object'
  )
    return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, index) => sameJsonValue(item, b[index]))
    );
  }
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every(
      (key) =>
        Object.hasOwn(right, key) && sameJsonValue(left[key], right[key]),
    )
  );
}

/** 比较同一表单在打开和保存时的独立 JSON 快照。日期先格式化，清空先转 null 或 []，必传 ID 和版本另附。 */
export function changedFields<T extends object>(
  original: Partial<T>,
  values: T,
): Partial<T> {
  const changes: Partial<T> = {};
  for (const key of Object.keys(values) as Array<keyof T>) {
    const value = values[key];
    if (value !== undefined && !sameJsonValue(original[key], value))
      changes[key] = value;
  }
  return changes;
}

const queryFields: Record<string, string[]> = {
  '/bank-cards/cover-templates': ['bankId', 'cardType'],
  '/bank-cards': [],
  '/bank-cards/banks': [],
  '/bank-cards/{id}': [],
  '/bank-cards/tags': [],
  '/system/bank-card-covers': [],
  '/system/bank-card-covers/page': [
    'bankId',
    'cardType',
    'isEnabled',
    'keyword',
    'page',
    'pageSize',
  ],
  '/system/bank-card-covers/banks': [],
  '/capture/options': [],
  '/docs/catalog': [],
  '/docs/operations': ['keyword', 'module', 'page', 'pageSize'],
  '/docs/operations/{operationId}': [],
  '/system/data-export-audits': ['page', 'pageSize', 'userId'],
  '/me/data-exports/catalog': [],
  '/me/data-exports/quota': [],
  '/me/data-exports': ['page', 'pageSize'],
  '/me/data-exports/{id}': [],
  '/me/data-exports/{id}/download': [],
  '/feedback/admin/list': [
    'endTime',
    'feedbackType',
    'keyword',
    'page',
    'pageSize',
    'startTime',
    'status',
    'userId',
  ],
  '/feedback/admin/{id}': [],
  '/feedback/admin/admin-users': [],
  '/feedback/my': [
    'endTime',
    'feedbackType',
    'keyword',
    'page',
    'pageSize',
    'startTime',
    'status',
    'userId',
  ],
  '/feedback/my/{id}': [],
  '/household/items': ['keyword', 'page', 'pageSize', 'status', 'typeId'],
  '/household/items/{id}': [],
  '/mcp/tools': [],
  '/membership/list': [],
  '/membership/stats': [],
  '/membership/{id}': [],
  '/system/membership-providers': [],
  '/membership/providers': [],
  '/membership/provider-icons': [],
  '/achievements': [],
  '/anniversaryRecords': ['isPinned'],
  '/anniversaryRecords/{id}': [],
  '/profile/annual-report': ['year'],
  '/b-video/query': ['keyword', 'page', 'pageSize', 'status'],
  '/b-video/by-bvid': ['bvid'],
  '/b-video/{id}': [],
  '/b-video/covers': ['ids'],
  '/b-video/getStatusCount': [],
  '/b-video/statistics': [],
  '/body-profile': [],
  '/cbti/admin/personalities': [],
  '/cbti/questions': [],
  '/cbti/personalities': [],
  '/cbti/personalities/{code}': [],
  '/cbti/results': [],
  '/cbti/result/{id}': [],
  '/creative-works/rankings': ['media'],
  '/creative-works/{id}/cover': [],
  '/creative-works/{id}/ranking-cover': [],
  '/csdn/stats': ['username'],
  '/csdn/articles': ['limit', 'username'],
  '/daily-status-records': ['endDate', 'startDate'],
  '/daily-status-records/options': ['page', 'pageSize'],
  '/dashboard/tasks': [],
  '/dashboard/card/{type}': [],
  '/device/query': [
    'endDate',
    'keyword',
    'maxPrice',
    'minPrice',
    'name',
    'page',
    'pageSize',
    'sort',
    'startDate',
    'status',
    'type',
  ],
  '/device/statistics': [
    'endDate',
    'keyword',
    'maxPrice',
    'minPrice',
    'startDate',
  ],
  '/device/{id}': [],
  '/event-records': ['page', 'pageSize'],
  '/exerciseRecord/types': [],
  '/exerciseRecord/query': [
    'description',
    'endDate',
    'exerciseTypeId',
    'page',
    'pageSize',
    'startDate',
  ],
  '/exerciseRecord/get/{id}': [],
  '/exerciseRecord/statistics/summary': [
    'description',
    'endDate',
    'exerciseTypeId',
    'startDate',
  ],
  '/exerciseRecord/statistics': [
    'description',
    'endDate',
    'exerciseTypeId',
    'startDate',
  ],
  '/exerciseRecord/statistics/light': [
    'description',
    'endDate',
    'exerciseTypeId',
    'startDate',
  ],
  '/exerciseRecord/dashboardSummary': ['lastDate', 'pageSize'],
  '/expense/query': [
    'counterparty',
    'endTime',
    'endTimeBefore',
    'expenseDesc',
    'expenseTypeId',
    'page',
    'pageSize',
    'payTypeId',
    'remark',
    'sort',
    'startTime',
    'tagIds',
    'tagMatchMode',
    'year',
  ],
  '/expense/statisticsByYear': [],
  '/expense/statisticsByMonth': [],
  '/expense/{expenseId}/device': [],
  '/expense/tags': [],
  '/expense/tags/summary': ['year'],
  '/home/sections/expense/calendar': ['date', 'granularity'],
  '/home/sections/income/calendar': ['date', 'granularity'],
  '/home/sections/finance/calendar': ['date', 'granularity'],
  '/life-footprints/map/config': [],
  '/life-footprints/map/search': ['keyword', 'region'],
  '/life-footprints/map/geocode': ['address'],
  '/life-footprints/map/reverse': ['latitude', 'longitude'],
  '/github/recent-commits': ['page', 'pageSize'],
  '/github/calendar': [],
  '/github/repos': ['page'],
  '/github/repository/{section}': ['name'],
  '/goals': ['isPinned', 'keyword', 'status', 'type'],
  '/goals/{id}/period': ['date'],
  '/notification/home-cards': [],
  '/home/sections/memo': [],
  '/home/sections/video': [],
  '/home/sections/wardrobe': [],
  '/home/sections/device': [],
  '/home/sections/weread-stats': ['granularity'],
  '/honorCategories': [],
  '/honorRecords': [],
  '/honorRecords/{id}': [],
  '/income/query': [
    'endTime',
    'endTimeBefore',
    'incomeTypeId',
    'page',
    'pageSize',
    'sort',
    'startTime',
    'year',
  ],
  '/income/statisticsByYear': [],
  '/income/statisticsByMonth': [],
  '/leetcode/data/{section}': [],
  '/life-footprints': [],
  '/life-footprints/{id}': [],
  '/mbti/test/{testId}': [],
  '/mbti/results': [],
  '/mbti/result/{id}': [],
  '/memo/query': ['content', 'page', 'pageSize'],
  '/memo/{id}': [],
  '/milestones': [],
  '/movie/page': [
    'director',
    'inProgressFirst',
    'page',
    'pageSize',
    'rankingListId',
    'statuses',
    'title',
    'type',
  ],
  '/movie/{id}': [],
  '/movie/parse-douban': ['url'],
  '/movie/active': [],
  '/notification/preferences': [],
  '/password/key': [],
  '/password/list': [],
  '/password/{id}': [],
  '/password/categories': [],
  '/f/{id:[a-f0-9]{64}}.{extension:png|jpg|webp|gif|bmp}': [],
  '/read-record/page': [
    'homeOrder',
    'inProgressFirst',
    'page',
    'pageSize',
    'rankingListId',
    'statuses',
    'title',
    'type',
  ],
  '/read-record/{id}': [],
  '/read-record/parse-douban': ['url'],
  '/read-record/active': [],
  '/sysDictData/query': [
    'descending',
    'dictLabel',
    'dictType',
    'page',
    'pageSize',
    'sortField',
  ],
  '/sysDictType/query': [
    'descending',
    'dictName',
    'page',
    'pageSize',
    'sortField',
  ],
  '/sysDictType/getByDictType': ['dictType'],
  '/file/preview/{id:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}}':
    [],
  '/file/download/{id:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}}':
    [],
  '/tasks': ['page', 'pageSize'],
  '/tasks/watched': [],
  '/tasks/{id}': [],
  '/tasks/projects': ['page', 'pageSize'],
  '/thought/query': [
    'content',
    'hiddenContent',
    'id',
    'isPinned',
    'page',
    'pageSize',
  ],
  '/thought/dashboard': [],
  '/timeRecord/query': ['date'],
  '/timeRecord/queryByDateRange': ['endDate', 'page', 'pageSize', 'startDate'],
  '/timeRecord/queryByDateRangeForAI': ['endDate', 'startDate'],
  '/timeRecord/{id}': [],
  '/timeRecord/recommendType': ['date', 'time'],
  '/timeRecord/recommendNext': ['date'],
  '/timeRecord/relateTypes': [],
  '/timeTrackerCategory/admin/list': [],
  '/timeTrackerCategory/list': [],
  '/timeTrackerCategory/all': [],
  '/timeTrackerCategory/hidden': [],
  '/movie/rankings/{id}/items': [],
  '/read-record/rankings/{id}/items': [],
  '/userDictData/admin/query': [
    'dictLabel',
    'dictType',
    'isEnabled',
    'page',
    'pageSize',
    'parentId',
  ],
  '/userDictData/query': [
    'dictLabel',
    'dictType',
    'isEnabled',
    'page',
    'pageSize',
    'parentId',
  ],
  '/userDictData/{id}': [],
  '/userDictType/dictTypeEnum': [],
  '/userDictType/getByDictType': ['dictType'],
  '/userbinds/list': ['includeDisabled'],
  '/system/wechat-bill-rules': [],
  '/system/wechat-bill-rules/expense-types': [],
  '/bill-import/wechat-rules': [],
  '/notification/channels/wechat-mini': [],
  '/weread/recent': ['cursor', 'includeProgress', 'pageSize'],
  '/weread/connection': [],
  '/weread/stats': ['baseTime', 'mode'],
  '/weread/notes': ['bookId'],
  '/weread/book-link': ['bookId'],
  '/weread/progress': ['bookId'],
  '/relationships/universities/search': ['keyword'],
  '/relationships/universities/{id}': [],
  '/relationships/graph': [],
  '/relationships/persons': [],
  '/relationships/persons/{id}': [],
  '/relationships/persons/search': ['keyword'],
  '/system/scheduled-jobs': [],
  '/system/scheduled-jobs/{id}/logs': ['page', 'pageSize'],
  '/api-key/list': [],
  '/auth/legal': [],
  '/message/admin/list': ['page', 'pageSize', 'userId'],
  '/message/{id}/weekly-analysis': [],
  '/message/list': ['isRead'],
  '/message/page': ['isRead', 'page', 'pageSize'],
  '/message/conversations': ['keyword', 'page', 'pageSize', 'unreadOnly'],
  '/message/conversations/{peer}/messages': ['afterId', 'beforeId', 'pageSize'],
  '/message/unread-count': [],
  '/auth/qr-login/{id}/status': [],
  '/user-center/list': ['keyword', 'page', 'pageSize'],
  '/auth/info': [],
  '/user/info': [],
  '/user/{id}/basic': [],
  '/auth/codes': [],
  '/auth/secondary-password/status': [],
  '/auth/secondary-lock/menus': [],
  '/auth/secondary-lock/unlocks': [],
  '/auth/username': [],
  '/auth/wechat/mini/capabilities': [],
  '/auth/wechat/web/capabilities': [],
  '/statistics/admin/sources': [],
  '/statistics/admin/views': [],
  '/statistics/views': [],
  '/statistics/views/{code}': [],
  '/statistics/views/{code}/options': ['field'],
  '/system/logs/{type:operation|access}': [
    'endDate',
    'page',
    'pageSize',
    'startDate',
    'username',
  ],
  '/system/logs/operation/{id}': [],
  '/system/logs/{type:operation|access}/export': [
    'endDate',
    'page',
    'pageSize',
    'startDate',
    'username',
  ],
  '/home/cards': [],
  '/menu/admin/tree': [],
  '/menu/admin/role-options': [],
  '/menu/all': ['client'],
  '/menu/search-keywords': ['client', 'version'],
  '/menu/visuals': ['client'],
  '/query/schema': [],
  '/quick-nav/candidates': ['client'],
  '/quick-nav/my': ['client'],
  '/system/storage/objects': ['cursor', 'pageSize', 'prefix'],
  '/system/storage/preview': ['key'],
  '/system/storage/download': ['key'],
  '/system-config/list': ['keyPrefix'],
  '/system-config/{key}': [],
  '/system/regions': ['parentCode'],
  '/system/regions/{code}/path': [],
  '/menu/preferences': ['client'],
  '/system/wardrobe-categories': [],
  '/wardrobe/items': [
    'categoryId',
    'keyword',
    'page',
    'pageSize',
    'season',
    'sort',
  ],
  '/wardrobe/items/{id}': [],
  '/wardrobe/stats': [],
  '/wardrobe/categories': [],
  '/wardrobe/outfits': [
    'itemId',
    'keyword',
    'page',
    'pageSize',
    'scene',
    'season',
    'sort',
  ],
  '/wardrobe/outfits/{id}': [],
};

const requestModels: Array<{
  list: boolean;
  method: string;
  model: keyof ApiRequests;
  path: string;
}> = [
  {
    method: 'PUT',
    path: '/bank-cards/order',
    model: 'BankCardMoveReq',
    list: false,
  },
  { method: 'POST', path: '/bank-cards', model: 'BankCardReq', list: false },
  {
    method: 'PUT',
    path: '/bank-cards/{id}',
    model: 'BankCardUpdateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/bank-cards/tags',
    model: 'BankCardTagReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/bank-cards/tags/{id}',
    model: 'BankCardTagUpdateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/system/bank-card-covers/order',
    model: 'BankCardMoveReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/system/bank-card-covers',
    model: 'BankCardCoverTemplateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/system/bank-card-covers/{id}',
    model: 'BankCardCoverTemplateUpdateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/system/bank-card-covers/{id}/enabled',
    model: 'BankCardCoverEnabledReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/me/data-exports/authorizations',
    model: 'ExportAuthorizeReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/me/data-exports',
    model: 'ExportCreateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/feedback/admin/{id}/reply',
    model: 'FeedbackCommentCreateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/feedback/admin/{id}/status',
    model: 'FeedbackStatusUpdateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/feedback/admin/batch',
    model: 'FeedbackBatchReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/feedback',
    model: 'FeedbackCreateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/feedback/{id}/comment',
    model: 'FeedbackCommentCreateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/household/items',
    model: 'HouseholdCreateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/household/items/{id}',
    model: 'HouseholdItemReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/household/items/order',
    model: 'ItemMoveReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/mcp/tools/call',
    model: 'ToolCallRequest',
    list: false,
  },
  {
    method: 'POST',
    path: '/membership',
    model: 'MembershipCreateReq',
    list: false,
  },
  { method: 'PUT', path: '/membership', model: 'MembershipReq', list: false },
  {
    method: 'PUT',
    path: '/membership/order',
    model: 'ItemMoveReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/system/membership-providers',
    model: 'MembershipProviderReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/system/membership-providers/{id}',
    model: 'MembershipProviderReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/achievements/{id}/wear',
    model: 'AchievementWearReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/achievements/seen',
    model: 'AchievementSeenReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/anniversaryRecords',
    model: 'AnniversaryRecordCreateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/anniversaryRecords',
    model: 'AnniversaryRecordUpdateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/anniversaryRecords/batchDelete',
    model: 'CommonReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/anniversaryRecords/{id}/pin',
    model: 'HomePinReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/anniversaryRecords/pinned-order',
    model: 'HomePinnedOrderReq',
    list: false,
  },
  { method: 'POST', path: '/b-video', model: 'BVideoCreateReq', list: false },
  {
    method: 'PUT',
    path: '/b-video/{id}',
    model: 'BVideoUpdateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/b-video/tagVideo',
    model: 'BVideoCreateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/b-video/syncProgress',
    model: 'BVideoProgressReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/body-profile',
    model: 'BodyProfileSaveReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/cbti/admin/personalities',
    model: 'CbtiPersonalitySaveReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/cbti/admin/personalities/{id}',
    model: 'CbtiPersonalitySaveReq',
    list: false,
  },
  { method: 'POST', path: '/cbti/test', model: 'CbtiTestReq', list: false },
  {
    method: 'POST',
    path: '/daily-status-records',
    model: 'DailyStatusCreateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/daily-status-records/{id}',
    model: 'DailyStatusUpdateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/daily-status-records/batch',
    model: 'DailyStatusBatchReq',
    list: false,
  },
  { method: 'POST', path: '/device', model: 'DeviceCreateReq', list: false },
  {
    method: 'PUT',
    path: '/device/{id}',
    model: 'DeviceUpdateReq',
    list: false,
  },
  { method: 'PUT', path: '/device/order', model: 'ItemMoveReq', list: false },
  {
    method: 'POST',
    path: '/read-record/import/douban/preview',
    model: 'DoubanBookImportReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/read-record/import/douban',
    model: 'DoubanBookImportReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/event-records',
    model: 'EventRecordCreateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/event-records',
    model: 'EventRecordUpdateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/exerciseRecord',
    model: 'ExerciseRecordCreateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/exerciseRecord/{id}',
    model: 'ExerciseRecordUpdateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/exerciseRecord/deleteBatch',
    model: 'CommonReq',
    list: false,
  },
  { method: 'POST', path: '/expense', model: 'ExpenseCreateReq', list: false },
  { method: 'PUT', path: '/expense', model: 'ExpenseUpdateReq', list: false },
  {
    method: 'POST',
    path: '/expense/saveBatch',
    model: 'ExpenseCreateReq',
    list: true,
  },
  {
    method: 'POST',
    path: '/expense/deleteBatch',
    model: 'CommonReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/expense/{expenseId}/device',
    model: 'ExpenseDeviceBindReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/expense/{expenseId}/device',
    model: 'DeviceCreateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/expense/tags',
    model: 'UserTagCreateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/expense/tags/{id}',
    model: 'UserTagUpdateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/expense/tags/order',
    model: 'UserTagOrderReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/expense/tags/batch',
    model: 'ExpenseTagBatchReq',
    list: false,
  },
  { method: 'POST', path: '/goals', model: 'GoalCreateReq', list: false },
  { method: 'PUT', path: '/goals', model: 'GoalUpdateReq', list: false },
  {
    method: 'POST',
    path: '/goals/period/preview',
    model: 'GoalCreateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/goals/{id}/period/preview',
    model: 'GoalCreateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/goals/{id}/entry',
    model: 'GoalEntryReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/goals/progress/preview',
    model: 'GoalProgressPreviewReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/goals/progress/refresh',
    model: 'GoalProgressRefreshReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/goals/batchDelete',
    model: 'CommonReq',
    list: false,
  },
  { method: 'PUT', path: '/goals/{id}/pin', model: 'HomePinReq', list: false },
  {
    method: 'PUT',
    path: '/goals/pinned-order',
    model: 'HomePinnedOrderReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/notification/home-cards/{cardKey}',
    model: 'HomeCardToggleReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/honorRecords',
    model: 'HonorRecordCreateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/honorRecords',
    model: 'HonorRecordUpdateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/honorRecords/batchDelete',
    model: 'CommonReq',
    list: false,
  },
  { method: 'POST', path: '/income', model: 'IncomeCreateReq', list: false },
  {
    method: 'PUT',
    path: '/income/{incomeId}',
    model: 'IncomeUpdateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/life-footprints',
    model: 'LifeFootprintSaveReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/life-footprints/batch',
    model: 'LifeFootprintBatchSaveReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/life-footprints/{id}',
    model: 'LifeFootprintSaveReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/mbti/result',
    model: 'MbtiResultSaveReq',
    list: false,
  },
  { method: 'POST', path: '/memo', model: 'MemoCreateReq', list: false },
  { method: 'PUT', path: '/memo/{id}', model: 'MemoUpdateReq', list: false },
  {
    method: 'POST',
    path: '/milestones',
    model: 'MilestoneCreateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/milestones',
    model: 'MilestoneUpdateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/milestones/batchDelete',
    model: 'CommonReq',
    list: false,
  },
  { method: 'POST', path: '/movie', model: 'MovieCreateReq', list: false },
  { method: 'PUT', path: '/movie', model: 'MovieReq', list: false },
  {
    method: 'POST',
    path: '/movie/import/douban/preview',
    model: 'DoubanMovieImportReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/movie/import/douban',
    model: 'DoubanMovieImportReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/notification/preferences',
    model: 'NotificationPreferenceUpdateReq',
    list: false,
  },
  { method: 'PUT', path: '/password/key', model: 'VaultKeyReq', list: false },
  {
    method: 'POST',
    path: '/password',
    model: 'PasswordVaultCreateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/password/{id}',
    model: 'PasswordVaultUpdateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/read-record',
    model: 'ReadRecordCreateReq',
    list: false,
  },
  { method: 'PUT', path: '/read-record', model: 'ReadRecordReq', list: false },
  {
    method: 'POST',
    path: '/sysDictData',
    model: 'SysDictDataCreateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/sysDictData/{id}',
    model: 'SysDictDataUpdateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/sysDictType',
    model: 'SysDictTypeCreateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/sysDictType/{id}',
    model: 'SysDictTypeUpdateReq',
    list: false,
  },
  { method: 'POST', path: '/tasks', model: 'TaskCreateReq', list: false },
  { method: 'PUT', path: '/tasks/{id}', model: 'TaskUpdateReq', list: false },
  {
    method: 'PUT',
    path: '/tasks/{id}/state',
    model: 'TaskStateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/tasks/{id}/delete',
    model: 'TaskDeleteReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/tasks/projects',
    model: 'TaskProjectCreateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/tasks/projects/{id}',
    model: 'TaskProjectUpdateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/tasks/projects/{id}/delete',
    model: 'TaskDeleteReq',
    list: false,
  },
  { method: 'POST', path: '/thought', model: 'ThoughtSaveReq', list: false },
  {
    method: 'PUT',
    path: '/thought/{id}',
    model: 'ThoughtUpdateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/thought/batchDelete',
    model: 'CommonReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/timeRecord',
    model: 'TimeRecordSaveReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/timeRecord/{id}',
    model: 'TimeRecordUpdateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/timeRecord/deleteByDate',
    model: 'TimeRecordDeleteByDateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/timeTrackerCategory/admin',
    model: 'TimeTrackerCategoryAdminCreateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/timeTrackerCategory/admin/order',
    model: 'TimeTrackerCategoryAdminMoveReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/timeTrackerCategory/admin/{id}',
    model: 'TimeTrackerCategoryAdminUpdateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/timeTrackerCategory',
    model: 'TimeTrackerCategoryCreateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/timeTrackerCategory',
    model: 'TimeTrackerCategoryUpdateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/timeTrackerCategory/reSort',
    model: 'TimeTrackerCategorySortReq',
    list: true,
  },
  {
    method: 'POST',
    path: '/userDictData/admin',
    model: 'UserDictDataAdminCreateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/userDictData/admin/{id}',
    model: 'UserDictDataAdminUpdateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/userDictData/admin/reSort',
    model: 'UserDictDataReSortReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/userDictData',
    model: 'UserDictDataCreateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/userDictData',
    model: 'UserDictDataUpdateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/userDictData/reSort',
    model: 'UserDictDataReSortReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/userbinds/verify',
    model: 'UserThirdPartyAccountVerifyReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/userbinds',
    model: 'UserThirdPartyAccountCreateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/userbinds',
    model: 'UserThirdPartyAccountUpdateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/userbinds/{id}/enabled',
    model: 'UserThirdPartyAccountEnabledReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/system/wechat-bill-rules',
    model: 'WechatBillRuleSaveReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/system/wechat-bill-rules/{id}',
    model: 'WechatBillRuleUpdateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/weread/connection',
    model: 'WereadConnectionReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/relationships/persons',
    model: 'PersonReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/relationships/persons/{id}',
    model: 'PersonReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/relationships',
    model: 'RelationshipReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/relationships/{id}',
    model: 'RelationshipUpdateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/system/scheduled-jobs/preview',
    model: 'ScheduledJobUpdateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/system/scheduled-jobs/{id}',
    model: 'ScheduledJobUpdateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/auth/account/close',
    model: 'CloseAccountReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/api-key/generate',
    model: 'ApiKeyGenerateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/api-key/{id}',
    model: 'ApiKeyUpdateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/auth/sendEmailCode',
    model: 'SendEmailCodeReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/auth/sendResetPasswordCode',
    model: 'SendEmailCodeReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/auth/resetPassword',
    model: 'ResetPasswordReq',
    list: false,
  },
  { method: 'POST', path: '/auth/register', model: 'RegisterReq', list: false },
  {
    method: 'POST',
    path: '/auth/browser-extension/authorize',
    model: 'BrowserExtensionAuthorizeReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/auth/browser-extension/exchange',
    model: 'BrowserExtensionExchangeReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/auth/browser-extension/refresh',
    model: 'BrowserExtensionRefreshReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/auth/browser-extension/revoke',
    model: 'BrowserExtensionRefreshReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/auth/email-binding/verify',
    model: 'VerifyEmailChangeReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/auth/email-binding/code',
    model: 'EmailBindingCodeReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/auth/email-binding',
    model: 'BindEmailReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/message/admin/send',
    model: 'MessageCreateReq',
    list: false,
  },
  { method: 'POST', path: '/message', model: 'MessageCreateReq', list: false },
  {
    method: 'POST',
    path: '/auth/qr-login/scan',
    model: 'QrLoginModels_ScanRequest',
    list: false,
  },
  {
    method: 'POST',
    path: '/auth/qr-login/decision',
    model: 'QrLoginModels_DecisionRequest',
    list: false,
  },
  {
    method: 'POST',
    path: '/auth/qr-login/consume',
    model: 'QrLoginModels_BrowserRequest',
    list: false,
  },
  {
    method: 'POST',
    path: '/auth/qr-login/cancel',
    model: 'QrLoginModels_BrowserRequest',
    list: false,
  },
  { method: 'POST', path: '/user-center', model: 'UserCreateReq', list: false },
  { method: 'PUT', path: '/user-center', model: 'UserUpdateReq', list: false },
  { method: 'POST', path: '/auth/login', model: 'LoginReq', list: false },
  {
    method: 'POST',
    path: '/auth/change-password',
    model: 'ChangePasswordReq',
    list: false,
  },
  { method: 'PUT', path: '/users', model: 'UpdateUserReq', list: false },
  {
    method: 'PUT',
    path: '/auth/secondary-password',
    model: 'SetSecondaryPasswordReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/auth/secondary-verify',
    model: 'SecondaryVerifyReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/auth/secondary-lock/menus',
    model: 'SaveSecondaryLockMenusReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/auth/reset-secondary-password',
    model: 'ResetSecondaryPasswordReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/auth/username',
    model: 'ChangeUsernameReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/auth/wechat/mini/login',
    model: 'WechatAuthRequests_Login',
    list: false,
  },
  {
    method: 'POST',
    path: '/auth/wechat/mini/register',
    model: 'WechatAuthRequests_Register',
    list: false,
  },
  {
    method: 'POST',
    path: '/auth/wechat/mini/bind',
    model: 'WechatAuthRequests_Bind',
    list: false,
  },
  {
    method: 'POST',
    path: '/auth/wechat/mini/password',
    model: 'WechatAuthRequests_InitializePassword',
    list: false,
  },
  {
    method: 'POST',
    path: '/auth/wechat/web/password',
    model: 'WechatWebLoginController_PasswordRequest',
    list: false,
  },
  {
    method: 'POST',
    path: '/auth/wechat/web/status',
    model: 'WechatWebLoginController_BrowserRequest',
    list: false,
  },
  {
    method: 'POST',
    path: '/auth/wechat/web/exchange',
    model: 'WechatWebLoginController_BrowserRequest',
    list: false,
  },
  {
    method: 'POST',
    path: '/auth/wechat/web/revoke',
    model: 'WechatWebLoginController_BrowserRequest',
    list: false,
  },
  {
    method: 'POST',
    path: '/auth/wechat/web/scan',
    model: 'WechatWebLoginController_ScanRequest',
    list: false,
  },
  {
    method: 'POST',
    path: '/auth/wechat/web/confirm',
    model: 'WechatWebLoginController_ConfirmRequest',
    list: false,
  },
  {
    method: 'POST',
    path: '/auth/wechat/web/cancel',
    model: 'WechatWebLoginController_ScanRequest',
    list: false,
  },
  {
    method: 'POST',
    path: '/query/access-token',
    model: 'QueryAccessModels_IssueRequest',
    list: false,
  },
  {
    method: 'POST',
    path: '/internal/query/access/evaluate',
    model: 'QueryAccessModels_EvaluateRequest',
    list: false,
  },
  {
    method: 'POST',
    path: '/internal/query/access/check-token',
    model: 'QueryAccessModels_CheckTokenRequest',
    list: false,
  },
  {
    method: 'POST',
    path: '/statistics/admin/views',
    model: 'StatisticDefinitionReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/statistics/admin/views/{id}',
    model: 'StatisticDraftReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/statistics/admin/preview',
    model: 'StatisticPreviewReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/statistics/admin/views/{id}/publish',
    model: 'StatisticRevisionReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/statistics/admin/views/{id}/disable',
    model: 'StatisticRevisionReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/statistics/query',
    model: 'StatisticQueryReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/home/cards/order',
    model: 'HomeCardOrderReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/home/cards/{key}',
    model: 'HomeCardToggleReq',
    list: false,
  },
  { method: 'POST', path: '/menu/admin', model: 'MenuSaveReq', list: false },
  {
    method: 'PUT',
    path: '/menu/admin/{id}',
    model: 'MenuSaveReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/menu/admin/{id}/visible-clients',
    model: 'MenuVisibilityUpdateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/menu/admin/{id}/sort',
    model: 'MenuSortUpdateReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/query/schema/relations',
    model: 'SchemaRelationSaveReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/query/schema/relations/{id}',
    model: 'SchemaRelationSaveReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/quick-nav/my',
    model: 'QuickNavSaveReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/system-config/{key}',
    model: 'SystemConfigUpdateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/menu/preferences',
    model: 'UserMenuHiddenSaveReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/system/wardrobe-categories',
    model: 'WardrobeCategorySaveReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/system/wardrobe-categories/{id}',
    model: 'WardrobeCategorySaveReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/wardrobe/items',
    model: 'WardrobeItemSaveReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/wardrobe/items/{id}',
    model: 'WardrobeItemSaveReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/wardrobe/categories',
    model: 'WardrobeCategorySaveReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/wardrobe/categories/{id}',
    model: 'WardrobeCategorySaveReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/wardrobe/items/order',
    model: 'ItemMoveReq',
    list: false,
  },
  {
    method: 'POST',
    path: '/wardrobe/outfits',
    model: 'OutfitCreateReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/wardrobe/outfits/order',
    model: 'ItemMoveReq',
    list: false,
  },
  {
    method: 'PUT',
    path: '/wardrobe/outfits/{id}',
    model: 'OutfitUpdateReq',
    list: false,
  },
];

function samePath(pattern: string, path: string): boolean {
  const expected = pattern.split('/');
  const actual = path.split('?')[0]?.split('/') ?? [];
  return (
    expected.length === actual.length &&
    expected.every((part, index) =>
      part.startsWith('{') ? actual[index] !== '' : part === actual[index],
    )
  );
}

/** GET 只发送接口支持的筛选与分页条件。 */
export function pickQuery(
  path: string,
  value: Record<string, unknown>,
): Record<string, unknown> {
  const entries = Object.entries(queryFields);
  const entry =
    entries.find(([pattern]) => pattern === path.split('?')[0]) ??
    entries.find(([pattern]) => samePath(pattern, path));
  if (!entry) return value;
  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (entry[1].includes(key) && item !== undefined && item !== null)
      result[key] = item;
  }
  return result;
}

/** 移动端存在动态业务路由，在请求边界按对应 DTO 选择字段。 */
export function minimalRequestPayload(
  path: string,
  method: string,
  value: unknown,
): unknown {
  if (value === null || value === undefined) return value;
  if (method === 'GET')
    return pickQuery(path, value as Record<string, unknown>);
  const route =
    requestModels.find(
      (entry) => entry.method === method && entry.path === path.split('?')[0],
    ) ??
    requestModels.find(
      (entry) => entry.method === method && samePath(entry.path, path),
    );
  if (!route) return value;
  return route.list
    ? pickPayloadList(route.model, value as unknown[])
    : pickPayload(route.model, value);
}

/** 响应模型：Controller 返回类型对应的 VO，用于读取响应。 */
export interface AchievementItemVO {
  code: null | string;
  category: null | string;
  name: null | string;
  condition: null | string;
  current: null | number;
  target: null | number;
  unit: null | string;
  hidden: boolean;
  unlocked: boolean;
  unlockedOn: null | string;
  unread: boolean;
  lockedMenuPath: null | string;
  trackingSince: null | string;
  menuPaths: Array<string> | null;
}

export interface AchievementOverviewVO {
  items: Array<AchievementItemVO> | null;
  refreshing: boolean;
  updatedAt: null | string;
  failedSources: Array<string> | null;
  wornCode: null | string;
}

export interface AchievementWearVO {
  wornCode: null | string;
}

export interface ActivityLogDetailVO {
  userId?: string;
  id?: string;
  logType?: string;
  username?: string;
  nickname?: string;
  clientIp?: string;
  browser?: string;
  functionName?: string;
  functionItem?: string;
  accessType?: string;
  requestPath?: string;
  requestMethod?: string;
  requestTime?: string;
  durationMs?: number;
  serverIp?: string;
  success?: boolean;
  createTime?: string;
  requestParams?: string;
}

export interface ActivityLogVO {
  userId?: string;
  id?: string;
  logType?: string;
  username?: string;
  nickname?: string;
  clientIp?: string;
  browser?: string;
  functionName?: string;
  functionItem?: string;
  accessType?: string;
  requestPath?: string;
  requestMethod?: string;
  requestTime?: string;
  durationMs?: number;
  serverIp?: string;
  success?: boolean;
  createTime?: string;
}

export interface AdminUserVO {
  id: null | string;
  username: null | string;
  nickname: null | string;
}

export interface AnniversaryRecordVO {
  isPinned?: number;
  pinnedSortOrder?: number;
  id?: string;
  title?: string;
  targetDate?: string;
  type?: string;
  remark?: string;
  color?: string;
  icon?: string;
}

export interface AnnualReportVO {
  year: number;
  currentYear: number;
  through: null | string;
  activeDays: number;
  monthlyDays: Array<number> | null;
  first: AnnualReportVO_Moment | null;
  streakDays: number;
  streakStart: null | string;
  moment: AnnualReportVO_Moment | null;
  time: AnnualReportVO_Time | null;
  exercise: AnnualReportVO_Exercise | null;
  books: AnnualReportVO_Works | null;
  movies: AnnualReportVO_Works | null;
  thoughts: number;
  memos: number;
  tasks: number;
  goals: number;
  events: number;
  milestones: number;
  devices: AnnualReportVO_Items | null;
  clothes: AnnualReportVO_Items | null;
  outfits: number;
  household: AnnualReportVO_Items | null;
  memberships: number;
  footprints: AnnualReportVO_Footprints | null;
  statusDays: number;
  honors: number;
  lockedMenuPath: null | string;
  expiresInMillis: null | number;
}

export interface AnnualReportVO_Category {
  name: null | string;
  minutes: number;
}

export interface AnnualReportVO_Exercise {
  days: number;
  favorite: null | string;
  favoriteDays: number;
}

export interface AnnualReportVO_Footprints {
  count: number;
  cities: number;
}

export interface AnnualReportVO_Items {
  count: number;
  firstDate: null | string;
  firstName: null | string;
}

export interface AnnualReportVO_Moment {
  date: null | string;
  sources: Array<string> | null;
}

export interface AnnualReportVO_Time {
  days: number;
  minutes: number;
  categories: Array<AnnualReportVO_Category> | null;
}

export interface AnnualReportVO_Works {
  count: number;
  firstDate: null | string;
  firstTitle: null | string;
}

export interface ApiKeyCreatedVO {
  apiKey?: string;
}

export interface ApiKeyVO {
  id: null | string;
  apiKey: null | string;
  remark: null | string;
  expiredAt: null | string;
  createTime: null | string;
  isExpired: boolean | null;
}

export interface AttachmentVO {
  id: null | string;
  fileName: null | string;
  fileSize: null | string;
  fileType: null | string;
  fileUrl: null | string;
}

export interface BVideoCoverVO {
  id: null | string;
  coverFileId: null | string;
  coverState: null | string;
}

export interface BVideoStatisticsVO {
  studiedSeconds: number;
  unstudiedSeconds: number;
  totalSeconds: number;
  studiedCount: number;
  unstudiedCount: number;
  notStartedCount: number;
  totalCount: number;
  progressPercentage: null | number;
}

export interface BVideoVO {
  coverFileId?: string;
  coverState?: string;
  id?: string;
  title?: string;
  url?: string;
  cover?: string;
  durationSeconds?: number;
  watchedDurationSeconds?: number;
  episodes?: number;
  currentEpisode?: number;
  status?: 'completed' | 'in_progress' | 'not_started' | 'on_hold';
  lastWatched?: string;
  notes?: string;
  bvid?: string;
  aid?: string;
  description?: string;
  ownerName?: string;
  pagesInfo?: string;
}

export interface BankCardCoverTemplateVO {
  id: null | string;
  name: null | string;
  bankId: null | string;
  bankName: null | string;
  cardType: null | string;
  sourceUrl: null | string;
  isEnabled: number;
  sortOrder: number;
  fileId: null | string;
  usageCount: null | number;
  publicUrl: null | string;
}

export interface BankCardCoverTemplateVO_Option {
  id: null | string;
  name: null | string;
  fileId: null | string;
  publicUrl: null | string;
}

export interface BankCardOrderVO {
  id: null | string;
  sortOrder: null | number;
}

export interface BankCardVO {
  id: null | string;
  bankId: null | string;
  bankName: null | string;
  bankCode: null | string;
  customBankName: null | string;
  cardName: null | string;
  alias: null | string;
  cardType: null | string;
  cardNoFirst4: null | string;
  cardNoLast4: null | string;
  branchName: null | string;
  status: null | string;
  openedDate: null | string;
  expiryMonth: null | string;
  creditLimit: null | number | string;
  balance: null | number | string;
  statementDay: null | number;
  repaymentDay: null | number;
  coverTemplateId: null | string;
  coverTemplateFileId: null | string;
  coverTemplatePublicUrl: null | string;
  coverTemplateName: null | string;
  coverColor: null | string;
  coverSourceUrl: null | string;
  sortOrder: null | number;
  remark: null | string;
  tags: Array<BankCardVO_Tag> | null;
  coverFileIds: Array<string> | null;
}

export interface BankCardVO_Bank {
  id: null | string;
  name: null | string;
  code: null | string;
  isEnabled: null | number;
}

export interface BankCardVO_Tag {
  id: null | string;
  name: null | string;
  color: null | string;
  isEnabled: null | number;
}

export interface BodyProfileVO {
  id: null | string;
  version: null | number;
  updateTime: null | string;
  bmi: null | number | string;
  heightCm: null | number | string;
  weightKg: null | number | string;
  bodyFatPercent: null | number | string;
  shoulderWidthCm: null | number | string;
  chestCm: null | number | string;
  upperArmCm: null | number | string;
  forearmCm: null | number | string;
  waistCm: null | number | string;
  hipCm: null | number | string;
  thighCm: null | number | string;
  calfCm: null | number | string;
  inseamCm: null | number | string;
  gender: null | string;
  measurementSide: null | string;
  armState: null | string;
  shoeSystem: null | string;
  topSize: null | string;
  trousersSize: null | string;
  shoeSize: null | string;
}

export interface BrowserExtensionSessionVO {
  userId: null | string;
  displayName: null | string;
  accessToken: null | string;
  refreshToken: null | string;
  expiresIn: number;
}

export interface CategoryVO {
  id: null | string;
  name: null | string;
  icon: null | string;
  parentId: null | string;
  sortOrder: null | number;
  preset: boolean | null;
  children: Array<CategoryVO_CategoryVO> | null;
}

export interface CategoryVO_CategoryVO {
  id: null | string;
  name: null | string;
  icon: null | string;
  parentId: null | string;
  sortOrder: null | number;
  preset: boolean | null;
  children: Array<CategoryVO> | null;
}

export interface CbtiPersonalityAdminVO {
  id: null | string;
  code: null | string;
  name: null | string;
  motto: null | string;
  color: null | string;
  vector: Array<number> | null;
  description: null | string;
  strengths: Array<string> | null;
  weaknesses: Array<string> | null;
  techStack: null | string;
  spirit: null | string;
  imageUrl: null | string;
  isSpecial: boolean | null;
  updateTime: null | string;
  createTime: null | string;
}

export interface CsdnArticleVO {
  id: null | string;
  title: null | string;
  url: null | string;
  description: null | string;
  postTime: null | string;
  viewCount: null | number;
  commentCount: null | number;
  likeCount: null | number;
  collectCount: null | number;
}

export interface CsdnStatsVO {
  viewCount: null | number;
  originalCount: null | number;
  rank: null | number;
  fansCount: null | number;
  likeCount: null | number;
  commentCount: null | number;
}

export interface DailyStatusBatchVO {
  insertedCount: number;
  skippedCount: number;
  records: Array<DailyStatusRecordVO> | null;
}

export interface DailyStatusOptionVO {
  statusText: null | string;
  stickerKey: null | string;
}

export interface DailyStatusRecordVO {
  id: null | string;
  statusDate: null | string;
  statusText: null | string;
  stickerKey: null | string;
}

export interface DashboardCardVO {
  type?: string;
  icon?: string;
  iconColor?: string;
  iconClickUrl?: string;
  title?: string;
  titleClickUrl?: string;
  value?: string;
  valueColor?: string;
  totalTitle?: string;
  totalValue?: string;
  refreshInterval?: number;
}

export interface DeviceStatisticsVO {
  type: null | string;
  count: number;
  amount: null | number | string;
  dailyCost: null | number | string;
  usingCount: number;
  idleCount: number;
  damagedCount: number;
  givenCount: number;
}

export interface DeviceVO {
  id?: string;
  name?: string;
  isPinned?: number;
  rating?: number;
  spec?: string;
  type?: string;
  status?: string;
  remark?: string;
  purchaseDate?: string;
  purchasePrice?: number | string;
  purchasePlace?: string;
  fileId?: string;
  endDate?: string;
}

export interface DictTypeOptionVO {
  value: null | string;
  label: null | string;
  maxLevel: number;
}

export interface DocumentationVO_Catalog {
  modules: Array<DocumentationVO_Module> | null;
  operationCount: number;
}

export interface DocumentationVO_Module {
  id: null | string;
  name: null | string;
  description: null | string;
  operationCount: number;
}

export interface DocumentationVO_OperationDetail {
  operationId: null | string;
  method: null | string;
  path: null | string;
  modules: Array<string> | null;
  definition: null | unknown;
}

export interface DocumentationVO_OperationPage {
  items: Array<DocumentationVO_OperationSummary> | null;
  total: number;
  page: number;
  pageSize: number;
}

export interface DocumentationVO_OperationSummary {
  operationId: null | string;
  name: null | string;
  method: null | string;
  path: null | string;
  modules: Array<string> | null;
}

export interface DoubanImportPreviewVO {
  total: number;
  newCount: number;
  duplicateCount: number;
  errorCount: number;
  duplicates: Array<DoubanImportPreviewVO_DuplicateItem> | null;
  errors: Array<DoubanImportPreviewVO_ErrorItem> | null;
}

export interface DoubanImportPreviewVO_DuplicateItem {
  rowNumber: null | number;
  doubanSubjectId: null | string;
  title: null | string;
  existingId: null | string;
  existingTitle: null | string;
}

export interface DoubanImportPreviewVO_ErrorItem {
  rowNumber: null | number;
  message: null | string;
}

export interface DoubanImportResultVO {
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
}

export interface EventRecordVO {
  id?: string;
  title?: string;
  participants?: string;
  eventType?: string;
  eventDate?: string;
  city?: string;
  venue?: string;
  ticketPrice?: number | string;
  seatInfo?: string;
  durationMinutes?: number;
  rating?: number;
  review?: string;
  purchasePlatform?: string;
  orderNumber?: string;
  files?: Array<AttachmentVO>;
}

export interface ExerciseDashboardDayVO {
  date: null | string;
  totalCount: null | number;
  items: Array<ExerciseDashboardItemVO> | null;
}

export interface ExerciseDashboardItemVO {
  exerciseTypeId?: string;
  typeLabel?: string;
  icon?: string;
  color?: string;
  count?: number;
  trend?: Array<ExerciseDashboardTrendPointVO>;
  prevDate?: string;
  prevCount?: number;
  deltaCount?: number;
  deltaPercent?: number;
}

export interface ExerciseDashboardSummaryVO {
  lastDate: null | string;
  hasMore: boolean | null;
  days: Array<ExerciseDashboardDayVO> | null;
}

export interface ExerciseDashboardTrendPointVO {
  date: null | string;
  count: number;
}

export interface ExerciseRecordVO {
  id?: string;
  exerciseTypeId?: string;
  exerciseDate?: string;
  exerciseCount?: number;
  description?: string;
  timeRecordId?: string;
}

export interface ExerciseStatisticsDTO {
  exerciseTypeId: null | string;
  exerciseDate: null | string;
  exerciseCount: null | number;
  description: null | string;
}

export interface ExerciseStatisticsPointVO {
  exerciseTypeId: null | string;
  exerciseDate: null | string;
  exerciseCount: null | number | string;
  recordCount: null | number;
}

export interface ExerciseTypeVO {
  id?: string;
  parentId?: string;
  dictLabel?: string;
  icon?: string;
  color?: string;
  isEnabled?: number;
  extraData?: string;
  recentRank?: number;
  frequentRank?: number;
}

export interface ExpStaByYearVO {
  year: null | number;
  month: null | number;
  bookkeepingAmount: null | number | string;
  typeId: null | string;
  typeName: null | string;
}

export interface ExpStaticByYearVO {
  year: null | number;
  month: null | number;
  detail: Array<ExpStaByYearVO> | null;
}

export interface ExpenseDeviceContextVO {
  device: DeviceVO | null;
  defaults: DeviceCreateReq | null;
}

export interface ExpensePageVO {
  total: null | number;
  totalAmount: null | string;
  items: Array<ExpenseVO> | null;
}

export interface ExpenseTagChangeVO {
  id: null | string;
  tags: Array<ExpenseTagVO> | null;
}

export interface ExpenseTagSummaryVO {
  tagId: null | string;
  name: null | string;
  color: null | string;
  icon: null | string;
  expenseCount: null | number;
  totalAmount: null | string;
}

export interface ExpenseTagVO {
  id: null | string;
  name: null | string;
  color: null | string;
  icon: null | string;
  isEnabled: null | number;
}

export interface ExpenseVO {
  tags?: Array<ExpenseTagVO>;
  id?: string;
  deviceId?: string;
  deviceName?: string;
  transactionAmount?: number | string;
  refundAmount?: number | string;
  bookkeepingAmount?: number | string;
  expenseTypeId?: string;
  payTypeId?: string;
  counterparty?: string;
  counterpartyAcct?: string;
  remark?: string;
  expenseDate?: string;
  expenseTime?: string;
  transactionId?: string;
  expenseDesc?: string;
  merchantOrderNo?: string;
  transactionStatus?: string;
  createTime?: string;
  updateTime?: string;
}

export interface ExportApplicationService_Catalog {
  version: null | string;
  artifactHours: number;
  datasets: Array<unknown> | null;
  verificationMethod: null | string;
  exclusions: Array<string> | null;
}

export interface ExportAuditController_AuditView {
  id: null | string;
  userId: null | string;
  jobId: null | string;
  eventType: null | string;
  resultCode: null | string;
  clientIp: null | string;
  traceId: null | string;
  details: null | string;
  eventTime: null | string;
}

export interface ExportJobVO {
  id: null | string;
  status: null | string;
  phase: null | string;
  errorCode: null | string;
  rowCount: number;
  fileBytes: null | string;
  fileName: null | string;
  sha256: null | string;
  artifactStatus: null | string;
  createTime: null | string;
  finishedAt: null | string;
  expiresAt: null | string;
}

export interface ExportQuotaService_Quota {
  month: null | string;
  limit: number;
  used: number;
  remaining: number;
  resetsAt: null | string;
}

export interface FeedbackCommentVO {
  id: null | string;
  userId: null | string;
  userName: null | string;
  roleType: null | string;
  content: null | string;
  files: Array<AttachmentVO> | null;
  createTime: null | string;
}

export interface FeedbackDetailVO {
  id: null | string;
  userId: null | string;
  userName: null | string;
  title: null | string;
  summary: null | string;
  feedbackType: null | string;
  status: null | string;
  priority: null | string;
  files: Array<AttachmentVO> | null;
  commentCount: null | number;
  createTime: null | string;
  updateTime: null | string;
  content: null | string;
  comments: Array<FeedbackCommentVO> | null;
}

export interface FeedbackVO {
  id: null | string;
  userId: null | string;
  userName: null | string;
  title: null | string;
  summary: null | string;
  feedbackType: null | string;
  status: null | string;
  priority: null | string;
  files: Array<AttachmentVO> | null;
  commentCount: null | number;
  createTime: null | string;
  updateTime: null | string;
}

export interface FinanceCalendarVO {
  granularity: null | string;
  date: null | string;
  period: null | string;
  label: null | string;
  startDate: null | string;
  endDate: null | string;
  month: null | string;
  today: null | string;
  amount: null | number | string;
  buckets: Array<FinanceCalendarVO_Bucket> | null;
  refreshInterval: number;
}

export interface FinanceCalendarVO_Bucket {
  key: null | string;
  label: null | string;
  startDate: null | string;
  endDate: null | string;
  amount: null | number | string;
  future: boolean;
}

export interface FinanceOverviewCalendarVO {
  granularity: null | string;
  date: null | string;
  period: null | string;
  label: null | string;
  startDate: null | string;
  endDate: null | string;
  month: null | string;
  today: null | string;
  amount: null | number | string;
  income: null | number | string;
  expense: null | number | string;
  balance: null | number | string;
  buckets: Array<FinanceOverviewCalendarVO_Bucket> | null;
  refreshInterval: number;
}

export interface FinanceOverviewCalendarVO_Bucket {
  key: null | string;
  label: null | string;
  startDate: null | string;
  endDate: null | string;
  amount: null | number | string;
  future: boolean;
  income: null | number | string;
  expense: null | number | string;
  balance: null | number | string;
}

export interface FootprintLocationVO {
  placeName: null | string;
  address: null | string;
  city: null | string;
  longitude: number;
  latitude: number;
  coordinateSystem: null | string;
  providerUid: null | string;
  precise: boolean;
  level: null | string;
  region: FootprintLocationVO_Region | null;
}

export interface FootprintLocationVO_Region {
  districtCode: null | string;
  townCode: null | string;
  townName: null | string;
}

export interface FootprintMapController_MapConfig {
  searchEnabled: boolean;
  coordinateSystem: null | string;
  tiles: null | unknown;
  tencent: null | unknown;
}

export interface GithubCommitVO {
  id: null | string;
  repo: null | string;
  repoUrl: null | string;
  commitUrl: null | string;
  message: null | string;
  date: null | string;
  avatar: null | string;
  actor: null | string;
}

export interface GoalConditionVO {
  measure: null | StatisticMeasureVO;
  value: null | number | string;
}

export interface GoalCycleVO {
  interval: number;
  scope: null | string;
  dates: Array<number> | null;
  excluded: Array<string> | null;
  mode: null | string;
  required: number;
  conditions: Array<GoalConditionVO> | null;
}

export interface GoalDayVO {
  date: null | string;
  values: Array<number | string> | null;
  achieved: boolean;
}

export interface GoalProgressPreviewVO {
  currentValue: null | number | string;
  achieved: boolean;
  progressPercent: number;
  variables: null | unknown;
}

export interface GoalVO {
  cycleRule?: GoalCycleVO;
  periodStart?: string;
  periodEnd?: string;
  cycleState?: string;
  achievedDays?: number;
  eligibleDays?: number;
  conditionNames?: Array<string>;
  conditionUnits?: Array<string>;
  periodValues?: Array<number | string>;
  todayValues?: Array<number | string>;
  periodDays?: Array<GoalDayVO>;
  progressMode?: string;
  viewMeasure?: StatisticMeasureVO;
  progressQuery?: string;
  progressVariables?: string;
  progressVariableBindings?: string;
  progressValuePath?: string;
  targetOperator?: string;
  isPinned?: number;
  pinnedSortOrder?: number;
  id?: string;
  type?: number;
  title?: string;
  description?: string;
  content?: string;
  status?: 'completed' | 'in_progress' | 'not_started' | 'on_hold';
  targetValue?: number | string;
  currentValue?: number | string;
  year?: number;
  month?: number;
  day?: number;
  parentId?: string;
  startDate?: string;
  endDate?: string;
  completedAt?: string;
  tags?: Array<string>;
  completedCount?: number;
  totalCount?: number;
  progressCheckedAt?: string;
  progressError?: string;
  progressVersion?: string;
}

export interface GraphEdgeVO {
  source: null | string;
  target: null | string;
  relationType: null | string;
  direction: null | string;
  description: null | string;
}

export interface GraphVO {
  nodes: Array<PersonBasicVO> | null;
  edges: Array<GraphEdgeVO> | null;
}

export interface HomeCardPreferenceVO {
  cardKey: null | string;
  group: null | string;
  title: null | string;
  icon: null | string;
  iconColor: null | string;
  isEnabled: null | number;
  sortOrder: number;
}

export interface HomeCardReminderVO {
  cardKey: null | string;
  title: null | string;
  isEnabled: number;
}

export interface HomeSectionVO_Device {
  id: null | string;
  fileId: null | string;
  name: null | string;
  rating: null | number;
  typeIcon: null | string;
  typeColor: null | string;
  purchaseDate: null | string;
  purchasePrice: null | number | string;
  usageDays: null | number;
  dailyCost: null | number | string;
}

export interface HomeSectionVO_Devices {
  items: Array<HomeSectionVO_Device> | null;
  refreshInterval: number;
}

export interface HomeSectionVO_Garment {
  id: null | string;
  name: null | string;
  fileId: null | string;
  brand: null | string;
  color: null | string;
  size: null | string;
  rating: null | number;
}

export interface HomeSectionVO_Items {
  items: Array<unknown> | null;
  refreshInterval: number;
}

export interface HomeSectionVO_Wardrobe {
  items: Array<HomeSectionVO_Garment> | null;
  refreshInterval: number;
}

export interface HonorCategoryVO {
  id?: string;
  name?: string;
  icon?: string;
  color?: string;
  sortOrder?: number;
}

export interface HonorRecordVO {
  id?: string;
  title?: string;
  description?: string;
  honorDate?: string;
  issuer?: string;
  level?: string;
  categoryId?: string;
  customCategory?: string;
  tags?: Array<string>;
  files?: Array<AttachmentVO>;
  isTop?: number;
  isPublic?: number;
  sortOrder?: number;
}

export interface HouseholdItemVO {
  id: null | string;
  fileId: null | string;
  typeName: null | string;
  effectiveExpiryDate: null | string;
  replacementDate: null | string;
  typeId: null | string;
  name: null | string;
  brand: null | string;
  spec: null | string;
  color: null | string;
  purchaseDate: null | string;
  purchasePrice: null | number | string;
  purchasePlace: null | string;
  startDate: null | string;
  endDate: null | string;
  expiryDate: null | string;
  afterOpenMonths: null | number;
  replacementDays: null | number;
  location: null | string;
  status: null | number;
  remark: null | string;
}

export interface IncStaByYearVO {
  year: null | number;
  month: null | number;
  grossAmount: null | number | string;
  typeId: null | string;
  typeName: null | string;
}

export interface IncStaticByYearVO {
  year: null | number;
  month: null | number;
  detail: Array<IncStaByYearVO> | null;
}

export interface IncomePageVO {
  total: null | number;
  totalAmount: null | string;
  items: Array<IncomeVO> | null;
}

export interface IncomeVO {
  id?: string;
  grossAmount?: number | string;
  incomeDate?: string;
  remark?: string;
  incomeTypeId?: string;
  taxAmount?: number | string;
  updateTime?: string;
}

export interface LegalPolicyService_PublicPolicies {
  version: null | string;
  effectiveDate: null | string;
  privacy: Array<Array<string>> | null;
  terms: Array<Array<string>> | null;
  operator: null | string;
  contactEmail: null | string;
}

export interface LifeFootprintVO {
  id: null | string;
  startDate: null | string;
  endDate: null | string;
  placeName: null | string;
  address: null | string;
  city: null | string;
  regionCode: null | string;
  longitude: null | number | string;
  latitude: null | number | string;
  coordinateSystem: null | string;
  providerUid: null | string;
  remark: null | string;
}

export interface MbtiResultDetailVO {
  id: null | string;
  testId: null | string;
  mbtiType: null | string;
  resultsPage: null | string;
  createTime: null | string;
  predictions: null | unknown;
  traitOrderConscious: null | unknown;
  traitOrderShadow: null | unknown;
  matches: null | unknown;
}

export interface MbtiResultVO {
  id?: string;
  testId?: string;
  mbtiType?: string;
  createTime?: string;
}

export interface MembershipIconCatalog_IconVO {
  key: null | string;
  name: null | string;
  url: null | string;
  color: null | string;
}

export interface MembershipProviderVO {
  id: null | string;
  name: null | string;
  code: null | string;
  category: null | string;
  iconKey: null | string;
  iconColor: null | string;
  sortOrder: null | number;
  isEnabled: null | number;
}

export interface MembershipStatsVO {
  activeCount: null | number;
  expiringCount: null | number;
  renewingCount: null | number;
  expiredCount: null | number;
  expiringThisMonthCount: null | number;
  renewingThisMonthCount: null | number;
  monthlyAmount: null | number | string;
}

export interface MembershipVO {
  id: null | string;
  name: null | string;
  category: null | string;
  provider: null | string;
  providerId: null | string;
  providerName: null | string;
  providerIconKey: null | string;
  providerIconColor: null | string;
  icon: null | string;
  color: null | string;
  startDate: null | string;
  expiryDate: null | string;
  price: null | number | string;
  billingCycle: null | string;
  monthlyAmount: null | number | string;
  autoRenew: null | number;
  isPinned: null | number;
  remark: null | string;
  status: null | string;
  remainingDays: null | string;
}

export interface MemoVO {
  id?: string;
  title?: string;
  content?: string;
  hiddenContent?: boolean;
  favorite?: boolean;
  createTime?: string;
  updateTime?: string;
}

export interface MenuAdminVO {
  id: null | string;
  parentId: null | string;
  name: null | string;
  path: null | string;
  searchKeywords: Array<string> | null;
  iconColor: null | string;
  component: null | string;
  redirect: null | string;
  meta: null | Record<string, unknown>;
  roles: null | string;
  sortOrder: null | number;
  visibleClients: null | number;
  children: Array<MenuAdminVO_MenuAdminVO> | null;
}

export interface MenuAdminVO_MenuAdminVO {
  id: null | string;
  parentId: null | string;
  name: null | string;
  path: null | string;
  searchKeywords: Array<string> | null;
  iconColor: null | string;
  component: null | string;
  redirect: null | string;
  meta: null | Record<string, unknown>;
  roles: null | string;
  sortOrder: null | number;
  visibleClients: null | number;
  children: Array<MenuAdminVO> | null;
}

export interface MenuRouteVO {
  id: null | string;
  path: null | string;
  searchKeywords: Array<string> | null;
  name: null | string;
  iconColor: null | string;
  component: null | string;
  redirect: null | string;
  meta: null | Record<string, unknown>;
  children: Array<MenuRouteVO_MenuRouteVO> | null;
}

export interface MenuRouteVO_MenuRouteVO {
  id: null | string;
  path: null | string;
  searchKeywords: Array<string> | null;
  name: null | string;
  iconColor: null | string;
  component: null | string;
  redirect: null | string;
  meta: null | Record<string, unknown>;
  children: Array<MenuRouteVO> | null;
}

export interface MenuSearchKeywordsVO {
  version: null | string;
  items: Array<MenuSearchKeywordsVO_Item> | null;
}

export interface MenuSearchKeywordsVO_Item {
  menuId: null | string;
  searchKeywords: Array<string> | null;
}

export interface MenuVisualVO {
  menuId: null | string;
  path: null | string;
  title: null | string;
  icon: null | string;
  iconColor: null | string;
}

export interface MenuVisualsVO {
  menus: Array<MenuVisualVO> | null;
  cards: null | Record<string, unknown>;
  bindingRequiredPaths?: Array<string>;
}

export interface MessageConversationVO {
  userId: null | string;
  username: null | string;
  avatarUrl: null | string;
  lastMessageId: null | string;
  lastMessage: null | string;
  time: null | string;
  unreadCount: number;
}

export interface MessageVO {
  id?: string;
  senderId?: string;
  receiverId?: string;
  title?: string;
  content?: string;
  weeklyStart?: string;
  type?: number;
  isRead?: boolean;
  createTime?: string;
}

export interface MilestoneVO {
  id?: string;
  title?: string;
  description?: string;
  date?: string;
  endDate?: string;
  type?: string;
  tags?: Array<string>;
}

export interface MovieParseVO {
  title: null | string;
  retryCoverWorkId: null | string;
  type: null | number;
  director: null | string;
  url: null | string;
  fileId: null | string;
  coverImgUrl: null | string;
  totalProgress: null | number;
}

export interface MovieVO {
  creativeWorkId: null | string;
  coverImgUrl: null | string;
  rankings: Array<RankingBadgeVO> | null;
  id: null | string;
  title: null | string;
  retryCoverWorkId: null | string;
  type: null | number;
  director: null | string;
  url: null | string;
  fileId: null | string;
  name: null | string;
  status: 'completed' | 'in_progress' | 'not_started' | 'on_hold' | null;
  totalProgress: null | number;
  currentProgress: null | number;
  startDate: null | string;
  finishDate: null | string;
  rating: null | number;
  remark: null | string;
}

export interface NotificationPreferenceVO {
  bizType: null | string;
  description: null | string;
  visible: boolean;
  channels: Array<NotificationPreferenceVO_ChannelState> | null;
}

export interface NotificationPreferenceVO_ChannelState {
  channel: null | string;
  isEnabled: null | number;
}

export interface OutfitFrameVO {
  zoom: number;
  x: number;
  y: number;
}

export interface OutfitItemVO {
  item: null | WardrobeItemVO;
  flatLayout: null | OutfitLayoutVO;
  wearLayout: null | OutfitLayoutVO;
}

export interface OutfitLayoutVO {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  z: number;
  manual: boolean;
  frame: null | OutfitFrameVO;
}

export interface PasswordVaultVO {
  id?: string;
  title?: string;
  website?: string;
  category?: string;
  username?: string;
  password?: string;
  salt?: string;
  remark?: string;
  favorite?: boolean;
  updateTime?: string;
}

export interface PersonBasicVO {
  id: null | string;
  name: null | string;
  avatar: null | string;
  category: null | string;
}

export interface PersonCompanyVO {
  name: null | string;
  startDate: null | string;
  endDate: null | string;
  ongoing: boolean;
}

export interface PersonDetailVO {
  id: null | string;
  name: null | string;
  avatar: null | string;
  category: null | string;
  description: null | string;
  tags: null | string;
  birthday: null | string;
  phone: null | string;
  email: null | string;
  primarySchool: null | string;
  juniorHighSchool: null | string;
  highSchool: null | string;
  undergraduateSchool: null | string;
  mastersSchool: null | string;
  doctoralSchool: null | string;
  undergraduateSchoolId: null | string;
  mastersSchoolId: null | string;
  doctoralSchoolId: null | string;
  companies: Array<PersonCompanyVO> | null;
  socialLinks: null | string;
  notes: null | string;
  relationships: Array<RelationshipDetailVO> | null;
}

export interface PersonVO {
  id: null | string;
  name: null | string;
  avatar: null | string;
  category: null | string;
  description: null | string;
  tags: null | string;
  birthday: null | string;
  phone: null | string;
  email: null | string;
  primarySchool: null | string;
  juniorHighSchool: null | string;
  highSchool: null | string;
  undergraduateSchool: null | string;
  mastersSchool: null | string;
  doctoralSchool: null | string;
  socialLinks: null | string;
  notes: null | string;
}

export interface QrLoginModels_Created {
  id: null | string;
  browserSecret: null | string;
  qrContent: null | string;
  verificationCode: null | string;
  expiresIn: number;
  pollInterval: number;
}

export interface QrLoginModels_Scanned {
  status: null | string;
  browser: null | string;
  requestedAt: null | string;
  verificationCode: null | string;
  expiresIn: number;
}

export interface QrLoginModels_Status {
  status: null | string;
  expiresIn: number;
}

export interface QueryAccessModels_Decision {
  userId: null | string;
  appId: null | string;
  grantId: null | string;
  role: null | string;
  scopes: null | unknown;
  expiresAt: string;
}

export interface QueryAccessModels_Issued {
  grantId: null | string;
  accessToken: null | string;
  tokenType: null | string;
  audience: null | string;
  appId: null | string;
  scopes: null | unknown;
  expiresAt: string;
  expiresIn: number;
}

export interface QueryAccessModels_TokenDecision {
  userId: null | string;
  appId: null | string;
  credentialId: null | string;
  credentialType: null | string;
  role: null | string;
  scopes: null | unknown;
  expiresAt: string;
}

export interface QuerySchemaVO {
  schema: null | string;
  tables: Array<SchemaTableVO> | null;
  relations: Array<SchemaRelationVO> | null;
}

export interface QuickNavCandidateVO {
  menuId: null | string;
  title: null | string;
  icon: null | string;
  color: null | string;
  path: null | string;
  searchKeywords: Array<string> | null;
  target: null | string;
  parentTitle: null | string;
}

export interface QuickNavItemVO {
  menuId: null | string;
  sortOrder: null | number;
  isEnabled: null | number;
  title: null | string;
  icon: null | string;
  color: null | string;
  path: null | string;
  target: null | string;
}

export interface RankingBadgeVO {
  creativeWorkId: null | string;
  rankingListId: null | string;
  name: null | string;
  rank: null | number;
}

export interface RankingOptionVO {
  id: null | string;
  name: null | string;
}

export interface ReadRecordParseVO {
  title: null | string;
  retryCoverWorkId: null | string;
  type: null | number;
  author: null | string;
  url: null | string;
  fileId: null | string;
  coverImgUrl: null | string;
  totalProgress: null | number;
}

export interface ReadRecordVO {
  creativeWorkId: null | string;
  coverImgUrl: null | string;
  rankings: Array<RankingBadgeVO> | null;
  id: null | string;
  title: null | string;
  retryCoverWorkId: null | string;
  type: null | number;
  author: null | string;
  publication: null | string;
  rating: null | number;
  markedDate: null | string;
  url: null | string;
  fileId: null | string;
  status: 'completed' | 'in_progress' | 'not_started' | 'on_hold' | null;
  totalProgress: null | number;
  currentProgress: null | number;
  startDate: null | string;
  finishDate: null | string;
  remark: null | string;
}

export interface RelationshipDetailVO {
  id: null | string;
  relationType: null | string;
  direction: null | string;
  description: null | string;
  tags: null | string;
  target: null | PersonBasicVO;
}

export interface RelationshipVO {
  id: null | string;
  relationType: null | string;
  direction: null | string;
  description: null | string;
  tags: null | string;
  target: null | PersonBasicVO;
}

export interface ScheduledJobLogVO {
  id: null | string;
  jobId: null | string;
  triggerType: null | string;
  status: null | string;
  scheduledTime: null | string;
  startTime: null | string;
  endTime: null | string;
  durationMs: null | string;
  message: null | string;
  createUser: null | string;
}

export interface ScheduledJobVO {
  id: null | string;
  jobCode: null | string;
  name: null | string;
  scheduleType: null | string;
  intervalMs: null | number;
  initialDelayMs: null | number;
  cron: null | string;
  isEnabled: null | number;
  revision: null | number;
  schedulerEnabled: boolean;
  nextExecutionTime: null | string;
}

export interface SchemaColumnVO {
  name: null | string;
  dataType: null | string;
  comment: null | string;
  nullable: boolean;
  primaryKey: boolean;
}

export interface SchemaRelationVO {
  id: null | string;
  sourceTable: null | string;
  targetTable: null | string;
  relationKey: null | string;
  displayName: null | string;
  relationKind: null | string;
  cardinality: null | string;
  columnMapping: Array<SchemaColumnMapping> | null;
  conditions: Array<SchemaRelationCondition> | null;
  description: null | string;
  valid: boolean;
  invalidReason: null | string;
}

export interface SchemaTableVO {
  name: null | string;
  comment: null | string;
  columns: Array<SchemaColumnVO> | null;
}

export interface StatisticAdminVO {
  id: null | string;
  revision: number;
  published: boolean;
  changed: boolean;
  definition: null | StatisticDefinitionVO;
}

export interface StatisticDayVO {
  date: null | string;
  value: null | number | string;
}

export interface StatisticDefinitionVO {
  code: null | string;
  name: null | string;
  source: null | string;
  dateField: null | string;
  relations: Array<string> | null;
  fields: Array<StatisticFieldVO> | null;
  filters: Array<StatisticFilterVO> | null;
}

export interface StatisticFieldVO {
  code: null | string;
  name: null | string;
  unit: null | string;
  kind: null | string;
  relation: null | string;
  dictionary: null | string;
  filterable: boolean;
  functions: Array<string> | null;
  options: Array<StatisticOptionVO> | null;
}

export interface StatisticFilterVO {
  field: null | string;
  operator: null | string;
  value: null | string;
}

export interface StatisticMeasureVO {
  view: null | string;
  field: null | string;
  function: null | string;
  filters: Array<StatisticFilterVO> | null;
}

export interface StatisticOptionVO {
  code: null | string;
  name: null | string;
  parentId?: string;
}

export interface StatisticResultVO {
  value: null | number | string;
  days: Array<StatisticDayVO> | null;
  label: null | string;
  unit: null | string;
}

export interface StatisticSourceVO {
  code: null | string;
  name: null | string;
  dates: Array<StatisticOptionVO> | null;
  relations: Array<StatisticOptionVO> | null;
  fields: Array<StatisticFieldVO> | null;
}

export interface StatisticViewVO {
  code: null | string;
  name: null | string;
  dateName: null | string;
  fields: Array<StatisticFieldVO> | null;
}

export interface StorageObjectVO {
  key: null | string;
  directory: boolean;
  size: string;
  lastModified: null | string;
  previewable: boolean;
}

export interface StoragePageVO {
  bucket: null | string;
  prefix: null | string;
  items: Array<StorageObjectVO> | null;
  nextCursor: null | string;
}

export interface SysDictDataPageVO {
  items: Array<SysDictDataRecordVO> | null;
  total: null | number;
  typeCounts: Array<SysDictTypeCountVO> | null;
}

export interface SysDictDataRecordVO {
  id?: string;
  dictTypeId?: string;
  dictName?: string;
  dictType?: string;
  sortOrder?: number;
  dictLabel?: string;
  dictValue?: string;
  cssClass?: string;
  listClass?: string;
  isDefault?: number;
  isEnabled?: number;
  remark?: string;
  updateTime?: string;
}

export interface SysDictDataVO {
  id: null | string;
  value: null | string;
  label: null | string;
}

export interface SysDictTypeCountVO {
  dictType: null | string;
  count: number;
}

export interface SysDictTypeDetailVO {
  sysDictTypeEntity: null | SysDictTypeVO;
  dictDetailList: Array<SysDictDataVO> | null;
}

export interface SysDictTypeVO {
  id?: string;
  dictName?: string;
  dictType?: string;
  isEnabled?: number;
  remark?: string;
  updateTime?: string;
}

export interface SystemConfigVO {
  configKey: null | string;
  configValue: null | string;
  configType: null | string;
  description: null | string;
  updateTime: null | string;
}

export interface SystemRegionVO {
  code: null | string;
  name: null | string;
  level: null | number;
  hasChildren: boolean;
}

export interface TaskProjectVO {
  id: null | string;
  name: null | string;
  icon: null | string;
  color: null | string;
  coverKey: null | string;
  version: null | number;
  createTime: null | string;
  totalCount: null | number;
  completedCount: null | number;
}

export interface TaskStepVO {
  id: null | string;
  title: null | string;
  isCompleted: null | number;
  sortOrder: null | number;
}

export interface TaskVO {
  id: null | string;
  projectId: null | string;
  title: null | string;
  remark: null | string;
  status: null | number;
  priority: null | number;
  isStarred: null | number;
  plannedDate: null | string;
  startTime: null | string;
  endTime: null | string;
  dueDate: null | string;
  coverKey: null | string;
  projectName: null | string;
  completedAt: null | string;
  version: null | number;
  createTime: null | string;
  steps: Array<TaskStepVO> | null;
}

export interface ThoughtRecordVO {
  id?: string;
  content?: string;
  remark?: string;
  isPinned?: number;
  hiddenContent?: boolean;
  createTime?: string;
  updateTime?: string;
}

export interface TimeRecordDateRangeVO {
  id?: string;
  categoryName?: string;
  date?: string;
  startMinute?: number;
  endMinute?: number;
  title?: string;
  description?: string;
  exercises?: Array<TimeRecordExerciseVO>;
}

export interface TimeRecordExerciseVO {
  exerciseName?: string;
  exerciseCount?: number;
}

export interface TimeRecordListVO {
  categoryId?: string;
  date?: string;
  startMinute?: number;
  endMinute?: number;
  title?: string;
  description?: string;
  durationMinutes?: number;
  relateType?: number;
  relateId?: string;
  isManual?: number;
  id?: string;
}

export interface TimeRecordRecommendationVO {
  recommend?: TimeRecordListVO;
  records?: Array<TimeRecordListVO>;
}

export interface TimeRecordVO {
  categoryId?: string;
  date?: string;
  startMinute?: number;
  endMinute?: number;
  title?: string;
  description?: string;
  durationMinutes?: number;
  relateType?: number;
  relateId?: string;
  isManual?: number;
  id?: string;
  exerciseVersion?: string;
  exercises?: Array<ExerciseRecordVO>;
}

export interface TimeTrackerCategoryOrderVO {
  id: string;
  sortOrder: number;
}

export interface TimeTrackerCategoryVO {
  isHidden?: boolean;
  preset?: boolean;
  id?: string;
  templateId?: string;
  parentId?: string;
  inheritParent?: boolean;
  name?: string;
  color?: string;
  icon?: string;
  description?: string;
  isTrackTime?: number;
  sortOrder?: number;
  isEnabled?: number;
}

export interface Top250ItemVO {
  workId: null | string;
  rank: null | number;
  title: null | string;
  subjectId: null | string;
  coverPath: null | string;
  completed: boolean;
  finishDate: null | string;
}

export interface UniversityDetailVO {
  id: null | string;
  name: null | string;
  people: Array<UniversityPersonVO> | null;
}

export interface UniversityOptionVO {
  id: null | string;
  name: null | string;
}

export interface UniversityPersonVO {
  id: null | string;
  name: null | string;
  stages: Array<string> | null;
}

export interface UserBasicInfoVO {
  id: null | string;
  nickname: null | string;
  avatarFileId: null | string;
  avatarUrl: null | string;
}

export interface UserDictDataSortVO {
  id: null | string;
  sortOrder: null | number;
}

export interface UserDictDataVO {
  parentId?: string;
  preset?: boolean;
  id?: string;
  templateId?: string;
  dictType?: string;
  sortOrder?: number;
  dictLabel?: string;
  dictValue?: string;
  color?: string;
  icon?: string;
  extraData?: string;
  isDefault?: number;
  isEnabled?: number;
  isReadonly?: number;
  remark?: string;
}

export interface UserDictTypeDetailVO {
  userDictTypeEntity?: UserDictTypeVO;
  dictDetailList?: Array<UserDictDataVO>;
}

export interface UserDictTypeVO {
  dictName?: string;
  dictType?: string;
}

export interface UserInfoVO {
  id: null | string;
  realName: null | string;
  username: null | string;
  accountUsername: null | string;
  hasPassword: boolean;
  wechatBound: boolean;
  phoneMasked: null | string;
  nickname: null | string;
  avatarFileId: null | string;
  avatarUrl: null | string;
  email: null | string;
  introduction: null | string;
  roles: Array<string> | null;
}

export interface UserLoginVO {
  id: null | string;
  realName: null | string;
  roles: Array<string> | null;
  username: null | string;
  accessToken: null | string;
}

export interface UserMenuPreferenceVO {
  menus: Array<UserMenuPreferenceVO_Menu> | null;
  hiddenMenuIds: Array<string> | null;
}

export interface UserMenuPreferenceVO_Menu {
  id: null | string;
  title: null | string;
  children: Array<UserMenuPreferenceVO_Menu> | null;
}

export interface UserTagVO {
  id: null | string;
  name: null | string;
  color: null | string;
  icon: null | string;
  isEnabled: null | number;
  scope: null | string;
  bizTypes: Array<string> | null;
  sortOrder: null | number;
  remark: null | string;
}

export interface UserThirdPartyAccountVO {
  id?: string;
  platform?: string;
  enabled?: boolean;
  platformUsername?: string;
  metaFields?: string;
}

export interface UserThirdPartyAccountVerifyVO {
  accountName: null | string;
}

export interface UserVO {
  id: null | string;
  username: null | string;
  nickname: null | string;
  avatarUrl: null | string;
  email: null | string;
  role: null | string;
  createTime: null | string;
  lastActiveTime: null | string;
  isOnline: boolean | null;
}

export interface UsernameChangeVO {
  accountUsername: null | string;
  year: number;
  remainingChanges: number;
}

export interface VaultKeyVO {
  ownerId: null | string;
  wrappedKey: null | string;
}

export interface WardrobeItemPageVO {
  items: Array<WardrobeItemVO> | null;
  usedCategoryIds: Array<string> | null;
  total: null | number;
  totalValue: null | number | string;
  seasonCount: null | Record<string, unknown>;
}

export interface WardrobeItemVO {
  id: null | string;
  name: null | string;
  isPinned: null | number;
  rating: null | number;
  status: null | string;
  categoryId: null | string;
  categoryName: null | string;
  color: null | string;
  brand: null | string;
  season: Array<string> | null;
  purchaseDate: null | string;
  purchasePrice: null | number | string;
  fileId: null | string;
  size: null | string;
  remark: null | string;
  createTime: null | string;
}

export interface WardrobeOutfitPageVO {
  items: Array<WardrobeOutfitVO> | null;
  total: number;
  scenes: Array<string> | null;
}

export interface WardrobeOutfitVO {
  id: null | string;
  name: null | string;
  scene: Array<string> | null;
  season: Array<string> | null;
  displayMode: null | string;
  rating: number;
  remark: null | string;
  version: number;
  hasCustomOrder: boolean;
  updateTime: null | string;
  items: Array<OutfitItemVO> | null;
}

export interface WardrobePresetVO {
  id: null | string;
  name: null | string;
  icon: null | string;
  parentId: null | string;
  sortOrder: null | number;
}

export interface WardrobeStatsVO {
  totalCount: null | number;
  categoryCount: null | Record<string, unknown>;
  seasonCount: null | Record<string, unknown>;
  totalValue: null | number | string;
  avgPurchasePrice: null | number | string;
}

export interface WechatBillRuleVO {
  id: null | string;
  keyword: null | string;
  goodsKeyword: null | string;
  transactionTypeKeyword: null | string;
  expenseTypeId: null | string;
}

export interface WechatLoginVO {
  id: null | string;
  realName: null | string;
  roles: Array<string> | null;
  username: null | string;
  accessToken: null | string;
  status: null | string;
  loginTicket: null | string;
  expiresIn: null | number;
  newUser: boolean;
  hasPassword: boolean;
  accountUsername: null | string;
}

export interface WechatSubscriptionService_Config {
  enabled: boolean;
  bound: boolean;
  bizType: null | string;
  templateId: null | string;
}

export interface WechatWebLoginService_Challenge {
  scene: null | string;
  browserSecret: null | string;
  qrCode: null | string;
  expiresIn: number;
}

export interface WechatWebLoginService_ScanResult {
  status: null | string;
  purpose: null | string;
}

export interface WeeklyAnalysisVO {
  period: null | string;
  previousPeriod: null | string;
  time: null | WeeklyAnalysisVO_Time;
  exercise: null | WeeklyAnalysisVO_Exercise;
  reading: null | WeeklyAnalysisVO_Reading;
}

export interface WeeklyAnalysisVO_Category {
  name: null | string;
  minutes: number;
  previousMinutes: number;
  value: null | string;
  previousValue: null | string;
  share: null | string;
  change: null | string;
}

export interface WeeklyAnalysisVO_Exercise {
  metric: null | WeeklyAnalysisVO_Metric;
  workouts: Array<WeeklyAnalysisVO_Workout> | null;
}

export interface WeeklyAnalysisVO_Metric {
  label: null | string;
  value: null | string;
  change: null | string;
  comparison: null | string;
  insight: null | string;
}

export interface WeeklyAnalysisVO_Reading {
  metric: null | WeeklyAnalysisVO_Metric;
  days: Array<WeeklyAnalysisVO_ReadingDay> | null;
}

export interface WeeklyAnalysisVO_ReadingDay {
  weekday: null | string;
  seconds: number;
  value: null | string;
}

export interface WeeklyAnalysisVO_Time {
  metric: null | WeeklyAnalysisVO_Metric;
  minutes: number;
  previousMinutes: number;
  previousValue: null | string;
  categories: Array<WeeklyAnalysisVO_Category> | null;
}

export interface WeeklyAnalysisVO_Workout {
  weekday: number;
  date: null | string;
  types: null | string;
}

export interface WereadBookLinkVO {
  deepLink: null | string;
}

export interface WereadConnectionVO {
  connected: boolean;
  lastSyncTime: null | string;
}

export interface WereadRecentVO {
  connected: boolean;
  books: Array<WereadRecentVO_Book> | null;
  nextCursor: null | string;
}

export interface WereadRecentVO_Book {
  bookId: null | string;
  title: null | string;
  author: null | string;
  cover: null | string;
  readUpdateTime: null | string;
  progress: null | number;
  deepLink?: string;
}

export interface WereadStatsVO {
  connected: boolean;
  granularity: null | string;
  periodStart: null | string;
  periodEnd: null | string;
  elapsedDays: number;
  buckets: Array<WereadStatsVO_Bucket> | null;
  totalSeconds: number;
  dailyAverageSeconds: number;
  previousPeriodStart: null | string;
  previousPeriodEnd: null | string;
  previousTotalSeconds: number;
  refreshInterval: number;
}

export interface WereadStatsVO_Bucket {
  key: null | string;
  label: null | string;
  seconds: number;
}
