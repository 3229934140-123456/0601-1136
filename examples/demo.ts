import {
  MetaverseTourSDK,
  type ScenicSpaceConfig,
  type PanoramicSpot,
  type TourRoute,
  type Hotspot,
  type AudioTrack,
  type AvatarConfig,
  type LanguageCode
} from '../src/index';

export const samplePanoramicSpots: PanoramicSpot[] = [
  {
    id: 'spot_daming_gong',
    name: {
      default: '大明宫含元殿',
      translations: {
        'en-US': 'Hanyuan Hall of Daming Palace',
        'ja-JP': '大明宮含元殿'
      }
    },
    description: {
      default: '唐代大明宫的正殿，是唐朝皇帝举行重大庆典和朝会的场所。',
      translations: {
        'en-US': 'The main hall of Daming Palace, where Tang Dynasty emperors held grand ceremonies and court meetings.'
      }
    },
    panoramaImageUrl: '/panoramas/daming-gong.jpg',
    thumbnailUrl: '/thumbnails/daming-gong.jpg',
    position: { x: 0, y: 0, z: 0 },
    accessibilityInfo: {
      wheelchairAccessible: true,
      audioGuideAvailable: true,
      seatingAvailable: true
    },
    hotspots: [
      {
        id: 'hotspot_dragon_throne',
        type: 'artifact',
        position: { x: 5, y: 2, z: -10 },
        title: {
          default: '龙椅',
          translations: { 'en-US': 'Dragon Throne' }
        },
        description: {
          default: '皇帝专用的御座，以珍贵木材雕刻而成，装饰金龙图案。',
          translations: {
            'en-US': 'The emperor\'s exclusive throne, carved from precious wood and decorated with golden dragon patterns.'
          }
        },
        iconUrl: '/icons/artwork.png',
        content: {
          artifactDetail: {
            id: 'artifact_dragon_throne',
            name: {
              default: '唐代龙椅',
              translations: { 'en-US': 'Tang Dynasty Dragon Throne' }
            },
            era: '公元618-907年',
            material: '紫檀木、金箔',
            dimensions: '高180cm x 宽120cm x 深90cm',
            images: ['/artifacts/dragon-throne-1.jpg', '/artifacts/dragon-throne-2.jpg'],
            narrationId: 'narr_dragon_throne',
            isCollectible: true
          }
        },
        triggers: [
          { type: 'click', action: 'show_detail' },
          { type: 'click', action: 'play_narration' }
        ]
      },
      {
        id: 'hotspot_qa_daming',
        type: 'qa',
        position: { x: -8, y: 1.5, z: -5 },
        title: {
          default: '知识问答',
          translations: { 'en-US': 'Quiz' }
        },
        iconUrl: '/icons/qa.png',
        content: {
          qaContent: {
            id: 'qa_daming_001',
            question: {
              default: '大明宫是哪个朝代的皇宫？',
              translations: {
                'en-US': 'Which dynasty\'s imperial palace was Daming Palace?'
              }
            },
            options: [
              {
                id: 'opt_a',
                text: { default: '汉朝', translations: { 'en-US': 'Han Dynasty' } },
                isCorrect: false
              },
              {
                id: 'opt_b',
                text: { default: '唐朝', translations: { 'en-US': 'Tang Dynasty' } },
                isCorrect: true,
                explanation: {
                  default: '正确！大明宫是唐朝的皇宫，始建于贞观八年（634年）。',
                  translations: {
                    'en-US': 'Correct! Daming Palace was the imperial palace of the Tang Dynasty, first built in 634 AD.'
                  }
                }
              },
              {
                id: 'opt_c',
                text: { default: '宋朝', translations: { 'en-US': 'Song Dynasty' } },
                isCorrect: false
              },
              {
                id: 'opt_d',
                text: { default: '明朝', translations: { 'en-US': 'Ming Dynasty' } },
                isCorrect: false
              }
            ],
            rewardPoints: 10
          }
        },
        triggers: [{ type: 'click', action: 'trigger_qa' }]
      },
      {
        id: 'hotspot_collect_001',
        type: 'collectible',
        position: { x: 10, y: 3, z: 2 },
        title: { default: '典藏徽章' },
        iconUrl: '/icons/collect.png',
        content: {
          collectibleInfo: {
            id: 'collect_daming_badge',
            name: { default: '大明宫探索徽章' },
            iconUrl: '/badges/daming-explorer.png',
            rarity: 'rare',
            description: { default: '完成大明宫游览获得的珍贵徽章。' }
          }
        },
        triggers: [{ type: 'click', action: 'collect' }]
      }
    ]
  },
  {
    id: 'spot_huashan',
    name: {
      default: '华山北峰',
      translations: {
        'en-US': 'Huashan North Peak',
        'ja-JP': '華山北峰'
      }
    },
    description: {
      default: '华山五峰之一，海拔1614米，因峰顶常有白云缭绕，又名云台峰。',
      translations: {
        'en-US': 'One of the five peaks of Huashan Mountain, at 1614 meters above sea level, also known as Yuntai Peak.'
      }
    },
    panoramaImageUrl: '/panoramas/huashan.jpg',
    thumbnailUrl: '/thumbnails/huashan.jpg',
    position: { x: 50, y: 100, z: 0 },
    accessibilityInfo: {
      wheelchairAccessible: false,
      audioGuideAvailable: true,
      seatingAvailable: false,
      additionalNotes: {
        default: '山路陡峭，建议穿着防滑鞋。',
        translations: { 'en-US': 'Steep paths, non-slip shoes recommended.' }
      }
    },
    hotspots: [
      {
        id: 'hotspot_checkpoint_huashan',
        type: 'checkpoint',
        position: { x: 0, y: 0, z: 0 },
        title: { default: '打卡点：华山北峰' },
        iconUrl: '/icons/checkpoint.png',
        triggers: [{ type: 'click', action: 'show_detail' }]
      }
    ]
  },
  {
    id: 'spot_xian_wall',
    name: {
      default: '西安城墙',
      translations: { 'en-US': "Xi'an City Wall" }
    },
    description: {
      default: '中国现存规模最大、保存最完整的古代城垣。',
      translations: {
        'en-US': 'The largest and best-preserved ancient city wall in China.'
      }
    },
    panoramaImageUrl: '/panoramas/xian-wall.jpg',
    position: { x: 100, y: 0, z: 50 },
    hotspots: []
  }
];

export const sampleRoutes: TourRoute[] = [
  {
    id: 'route_classic_xian',
    name: {
      default: '西安经典路线',
      translations: { 'en-US': "Classic Xi'an Tour" }
    },
    description: {
      default: '游览西安最具代表性的历史文化景点，深度体验千年古都的魅力。',
      translations: {
        'en-US': 'Visit the most representative historical and cultural attractions of Xi\'an, and experience the charm of the thousand-year-old ancient capital.'
      }
    },
    points: [
      { spotId: 'spot_daming_gong', order: 0, estimatedTime: 30, narrationId: 'narr_route_intro', checkpointRequired: true },
      { spotId: 'spot_xian_wall', order: 1, estimatedTime: 20, checkpointRequired: true },
      { spotId: 'spot_huashan', order: 2, estimatedTime: 60, checkpointRequired: true }
    ],
    estimatedDuration: 180,
    difficulty: 'medium',
    thumbnailUrl: '/routes/classic-xian.jpg'
  },
  {
    id: 'route_huashan_adventure',
    name: {
      default: '华山探险路线',
      translations: { 'en-US': 'Huashan Adventure Route' }
    },
    description: {
      default: '攀登五岳之一的华山，体验惊险刺激的长空栈道。',
      translations: {
        'en-US': 'Climb one of the Five Great Mountains and experience the thrilling Plank Walk in the Sky.'
      }
    },
    points: [
      { spotId: 'spot_huashan', order: 0, estimatedTime: 120, checkpointRequired: true }
    ],
    estimatedDuration: 120,
    difficulty: 'hard',
    thumbnailUrl: '/routes/huashan-adventure.jpg'
  }
];

export const sampleScenicSpace: ScenicSpaceConfig = {
  id: 'scenic_xian_metaverse',
  name: {
    default: '西安元宇宙文旅空间',
    translations: { 'en-US': "Xi'an Metaverse Tourism Space" }
  },
  description: {
    default: '沉浸式体验千年古都西安的历史文化风貌，穿越时空感受大唐盛世。',
    translations: {
      'en-US': 'Immersive experience of the historical and cultural style of the thousand-year-old capital Xi\'an.'
    }
  },
  coverImage: '/covers/xian-metaverse.jpg',
  panoramicSpots: samplePanoramicSpots,
  routes: sampleRoutes,
  ticketInfo: {
    enabled: true,
    bookingUrl: 'https://example.com/book/xian',
    priceInfo: {
      default: '成人票 ¥120，学生票 ¥60',
      translations: { 'en-US': 'Adult ¥120, Student ¥60' }
    },
    openTime: {
      default: '08:00 - 18:00（全年开放）',
      translations: { 'en-US': '08:00 - 18:00 (Open all year)' }
    },
    contactInfo: {
      default: '客服电话：400-123-4567',
      translations: { 'en-US': 'Hotline: 400-123-4567' }
    }
  },
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-06-01T00:00:00Z'
};

export const sampleAudioTracks: AudioTrack[] = [
  {
    id: 'narr_dragon_throne',
    title: {
      default: '龙椅讲解',
      translations: { 'en-US': 'Dragon Throne Narration' }
    },
    audioUrl: '/audio/dragon-throne-zh.mp3',
    duration: 180,
    language: 'zh-CN',
    subtitles: [
      { startTime: 0, endTime: 8, text: '欢迎来到大明宫含元殿。' },
      { startTime: 8, endTime: 20, text: '在您正前方的是唐代皇帝专用的龙椅。' },
      { startTime: 20, endTime: 45, text: '这把龙椅采用珍贵的紫檀木精雕细琢而成，表面装饰着栩栩如生的金龙图案。' },
      { startTime: 45, endTime: 70, text: '龙椅象征着至高无上的皇权，只有皇帝本人才能落座。' },
      { startTime: 70, endTime: 100, text: '据史料记载，唐朝的21位皇帝都曾在此坐朝听政，处理国家大事。' },
      { startTime: 100, endTime: 130, text: '安史之乱后，大明宫遭到严重破坏，这把龙椅是后世根据历史记载复原的。' },
      { startTime: 130, endTime: 175, text: '龙椅的雕刻工艺精湛，每一条龙都由技艺高超的工匠花费数月时间精心完成。' },
      { startTime: 175, endTime: 180, text: '感谢您的聆听，祝您参观愉快！' }
    ],
    transcript: {
      default: '欢迎来到大明宫含元殿。在您正前方的是唐代皇帝专用的龙椅...'
    }
  },
  {
    id: 'narr_dragon_throne_en',
    title: { default: 'Dragon Throne Narration' },
    audioUrl: '/audio/dragon-throne-en.mp3',
    duration: 200,
    language: 'en-US',
    subtitles: [
      { startTime: 0, endTime: 10, text: 'Welcome to Hanyuan Hall of Daming Palace.' },
      { startTime: 10, endTime: 25, text: 'Right in front of you is the Dragon Throne, exclusive to Tang Dynasty emperors.' }
    ]
  },
  {
    id: 'narr_route_intro',
    title: {
      default: '经典路线导览',
      translations: { 'en-US': 'Classic Route Guide' }
    },
    audioUrl: '/audio/route-intro.mp3',
    duration: 60,
    language: 'zh-CN',
    subtitles: [
      { startTime: 0, endTime: 15, text: '欢迎参加西安经典路线游览！' },
      { startTime: 15, endTime: 35, text: '我们将依次游览大明宫、西安城墙和华山。' },
      { startTime: 35, endTime: 55, text: '全程约需3小时，请准备好舒适的鞋履。' },
      { startTime: 55, endTime: 60, text: '让我们开始这段精彩的旅程吧！' }
    ]
  }
];

export const sampleAvatarConfig: AvatarConfig = {
  id: 'avatar_user_001',
  userId: 'user_12345',
  displayName: '旅行者小明',
  avatarUrl: '/avatars/default-traveler.png',
  modelUrl: '/models/traveler.glb',
  color: '#6366f1',
  badges: ['first_visit', 'history_lover']
};

export async function createDemoSDK(): Promise<MetaverseTourSDK> {
  const sdk = new MetaverseTourSDK({
    container: '#metaverse-container',
    userId: 'user_12345',
    scenicSpaceId: 'scenic_xian_metaverse',
    language: 'zh-CN',
    debug: true,
    theme: {
      type: 'light',
      primaryColor: '#6366f1',
      accentColor: '#06b6d4'
    },
    accessibility: {
      enabled: true,
      screenReaderSupport: true,
      audioDescriptions: true
    },
    offlineCache: {
      enabled: true,
      autoCacheOnEnter: true,
      cacheStrategy: 'smart',
      maxCacheSize: 200 * 1024 * 1024
    }
  });

  await sdk.initialize(sampleScenicSpace);

  sdk.registerAudioTracks(sampleAudioTracks);
  sdk.setAvatarConfig(sampleAvatarConfig);

  return sdk;
}

export async function runDemo(): Promise<void> {
  console.log('🚀 启动元宇宙旅游SDK演示...');

  const sdk = await createDemoSDK();

  sdk.on('space:loaded', (space) => {
    console.log(`✅ 空间加载完成: ${space.name.default}`);
  });

  sdk.on('spot:changed', (newSpot) => {
    console.log(`📍 切换到景点: ${newSpot.name.default}`);
  });

  sdk.on('route:started', (route) => {
    console.log(`🧭 开始路线: ${route.name.default}`);
  });

  sdk.on('route:completed', (route) => {
    console.log(`🏁 完成路线: ${route.name.default}`);
  });

  sdk.on('hotspot:clicked', (hotspot) => {
    console.log(`👆 点击热点: ${hotspot.title.default}`);
  });

  sdk.on('qa:answered', (qa, selectedOptionId, isCorrect) => {
    console.log(`❓ 问答 ${qa.id}: ${isCorrect ? '回答正确！' : '回答错误'}`);
  });

  sdk.on('collectible:collected', (collectible) => {
    console.log(`💎 收集到: ${collectible.name.default}`);
  });

  sdk.on('audio:play', (trackId) => {
    console.log(`🔊 播放音频: ${trackId}`);
  });

  sdk.on('subtitle:show', (cue) => {
    console.log(`💬 [${cue.startTime.toFixed(1)}s] ${cue.text}`);
  });

  console.log('\n📋 可用景点:');
  sdk.getAllSpots().forEach((spot, i) => {
    console.log(`  ${i + 1}. ${spot.name.default} (${spot.id})`);
  });

  console.log('\n🗺️ 可用路线:');
  sdk.getAllRoutes().forEach((route, i) => {
    console.log(`  ${i + 1}. ${route.name.default} (${route.points.length}个景点, 约${route.estimatedDuration}分钟)`);
  });

  console.log('\n🎬 开始演示交互...');

  console.log('\n1️⃣ 导航到大明宫...');
  await sdk.navigateToSpot('spot_daming_gong');

  console.log('\n2️⃣ 播放龙椅讲解...');
  await sdk.playNarration('narr_dragon_throne', {
    autoPlay: false,
    showSubtitles: true
  });

  console.log('\n3️⃣ 点击龙椅热点...');
  sdk.clickHotspot('hotspot_dragon_throne');

  console.log('\n4️⃣ 回答知识问答...');
  const qaResult = sdk.answerQA('hotspot_qa_daming', 'opt_b');
  console.log(`问答结果: ${qaResult.isCorrect ? '✅ 正确' : '❌ 错误'}`);

  console.log('\n5️⃣ 开始经典路线...');
  await sdk.startRoute('route_classic_xian');

  console.log('\n6️⃣ 前往下一个景点...');
  await sdk.goToNextRoutePoint();

  console.log('\n7️⃣ 拍照留念...');
  const photo = await sdk.capturePhoto({ mode: 'photo' });
  if (photo) {
    console.log(`📷 拍照成功: ${photo.id}, 尺寸: ${photo.width}x${photo.height}`);

    console.log('\n8️⃣ 生成纪念卡...');
    const card = await sdk.generateSouvenirCard(photo.id, {
      templateId: 'polaroid',
      title: { default: '我的西安之旅', translations: { 'en-US': 'My Xi\'an Trip' } }
    });
    if (card) {
      console.log(`🎴 纪念卡已生成: ${card.id}`);

      console.log('\n9️⃣ 分享纪念卡...');
      const shared = await sdk.shareSouvenir(card.id, {
        platform: 'wechat',
        title: '我在元宇宙游览了西安！',
        description: '快来一起体验元宇宙文旅吧～'
      });
      console.log(`分享${shared ? '成功' : '未完成（需要真实设备）'}`);
    }
  }

  console.log('\n1️⃣0️⃣ 完成路线...');
  await sdk.completeRoute();

  console.log('\n📊 数据统计:');
  const analytics = sdk.getAnalytics();
  if (analytics) {
    console.log(`  总时长: ${(sdk.getTotalDuration() / 1000).toFixed(1)}秒`);
    console.log(`  参观景点: ${analytics.spotVisits.length}个`);
    console.log(`  热点交互: ${analytics.hotspotInteractions.length}次`);
    console.log(`  照片数量: ${analytics.photosTaken}张`);
    console.log(`  分享次数: ${analytics.sharesCount}次`);
    console.log(`  完成路线: ${sdk.getCompletedRoutesCount()}条`);
  }

  console.log('\n1️⃣1️⃣ 提交满意度评价...');
  const survey = sdk.submitSatisfaction({
    overallRating: 5,
    contentRating: 5,
    usabilityRating: 4,
    visualRating: 5,
    feedback: '体验非常棒，场景很逼真！希望能增加更多互动玩法。'
  });
  console.log(`满意度提交成功: ${survey.overallRating}/5分`);

  console.log('\n1️⃣2️⃣ 切换语言到英文...');
  sdk.setLanguage('en-US');
  const currentSpot = sdk.getCurrentSpot();
  console.log(`当前景点（英文）: ${currentSpot?.name.translations?.['en-US'] || currentSpot?.name.default}`);

  console.log('\n🎭 切换主题到暗色模式...');
  sdk.setThemeType('dark');
  console.log(`主题类型: ${sdk.getTheme().type}`);

  console.log('\n👥 创建多人同游队伍...');
  const team = sdk.createTeam({
    teamName: '西安探险小队',
    leaderId: 'user_12345',
    leaderName: '旅行者小明',
    leaderAvatarUrl: '/avatars/leader.png',
    maxMembers: 6,
    isPrivate: false
  });
  console.log(`队伍创建成功: ${team.teamName}, ID: ${team.teamId}`);

  const member = sdk.joinTeam(team.teamId, {
    userId: 'user_67890',
    displayName: '游客小红',
    avatarUrl: '/avatars/member1.png'
  });
  if (member) {
    console.log(`${member.displayName} 加入队伍，当前人数: ${sdk.getTeamMembers().length}`);
  }

  console.log('\n📣 队长发起集合...');
  const gatherAlert = sdk.requestGather('user_12345', {
    message: '大家请到门口集合，我们要出发啦！'
  });
  if (gatherAlert) {
    console.log(`集合提示已发送: ${gatherAlert.message}`);
  }

  console.log('\n💾 检查缓存状态...');
  const cacheStats = sdk.getCacheStats();
  console.log(`缓存项目: ${cacheStats.totalItems}个, 已用空间: ${(cacheStats.usedSize / 1024 / 1024).toFixed(2)}MB`);

  console.log('\n🎉 演示完成！SDK状态:');
  console.log(`  初始化: ${sdk.isInitialized() ? '是' : '否'}`);
  console.log(`  当前景点: ${sdk.getCurrentSpot()?.name.default || '无'}`);
  console.log(`  当前语言: ${sdk.getLanguage()}`);
  console.log(`  收藏热点: ${sdk.getFavorites().length}个`);
  console.log(`  收藏品: ${sdk.getCollectState().collectedIds.length}/${sdk.getCollectState().totalCollectibles}`);

  console.log('\n💡 提示: 调用 sdk.destroy() 可清理SDK资源');
}

if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).runMetaverseTourDemo = runDemo;
  (window as unknown as Record<string, unknown>).createMetaverseTourDemoSDK = createDemoSDK;
}
