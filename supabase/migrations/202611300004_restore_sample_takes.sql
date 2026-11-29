-- Restore the original, clearly labeled fictional community without changing real content.
-- This is a one-time user-requested beta content import; repeat starts do not duplicate it.
do $samples$
begin
 if exists(select 1 from(values ('00000000-0000-4000-8000-000000000001','mayachen'),
('00000000-0000-4000-8000-000000000002','sample-jules'),
('00000000-0000-4000-8000-000000000003','sample-noah'),
('00000000-0000-4000-8000-000000000004','ethanb'),
('00000000-0000-4000-8000-000000000005','sample-amira'),
('00000000-0000-4000-8000-000000000006','sample-sam'),
('00000000-0000-4000-8000-000000000007','oliviaj'),
('00000000-0000-4000-8000-000000000008','sample-leo'),
('00000000-0000-4000-8000-000000000009','sample-ava'),
('00000000-0000-4000-8000-000000000010','alexr'),
('00000000-0000-4000-8000-000000000011','sample-liv'),
('00000000-0000-4000-8000-000000000012','sofial'),
('00000000-0000-4000-8000-000000000013','danpark'))expected(id,handle)
 join public.profiles p on p.id=expected.id::uuid or p.handle=expected.handle
 where not p.sample or p.id<>expected.id::uuid or p.handle<>expected.handle)then raise exception 'Sample identity conflict; real profiles were not changed.';end if;
 if exists(select 1 from(values ('t1','00000000-0000-4000-8000-000000000001'),
('t2','00000000-0000-4000-8000-000000000004'),
('t3','00000000-0000-4000-8000-000000000007'),
('t4','00000000-0000-4000-8000-000000000010'),
('t5','00000000-0000-4000-8000-000000000012'),
('t6','00000000-0000-4000-8000-000000000013'),
('t7','00000000-0000-4000-8000-000000000001'),
('t8','00000000-0000-4000-8000-000000000007'),
('t9','00000000-0000-4000-8000-000000000004'),
('t10','00000000-0000-4000-8000-000000000012'),
('t11','00000000-0000-4000-8000-000000000013'),
('t12','00000000-0000-4000-8000-000000000010'),
('t13','00000000-0000-4000-8000-000000000007'),
('t14','00000000-0000-4000-8000-000000000001'),
('t15','00000000-0000-4000-8000-000000000012'),
('t16','00000000-0000-4000-8000-000000000010'),
('t17','00000000-0000-4000-8000-000000000004'),
('t18','00000000-0000-4000-8000-000000000012'),
('t19','00000000-0000-4000-8000-000000000007'),
('t20','00000000-0000-4000-8000-000000000001'),
('t21','00000000-0000-4000-8000-000000000013'),
('t22','00000000-0000-4000-8000-000000000004'),
('t23','00000000-0000-4000-8000-000000000010'),
('t24','00000000-0000-4000-8000-000000000012'),
('t25','00000000-0000-4000-8000-000000000013'),
('t26','00000000-0000-4000-8000-000000000010'),
('t27','00000000-0000-4000-8000-000000000001'),
('t28','00000000-0000-4000-8000-000000000004'),
('t29','00000000-0000-4000-8000-000000000007'),
('t30','00000000-0000-4000-8000-000000000013'))expected(id,owner)
 join public.posts p on p.id=expected.id where p.user_id<>expected.owner::uuid)then raise exception 'Sample take conflict; real takes were not changed.';end if;
 if exists(select 1 from(values ('r1','00000000-0000-4000-8000-000000000002','t1'),
('r2','00000000-0000-4000-8000-000000000003','t1'),
('r3','00000000-0000-4000-8000-000000000005','t2'),
('r4','00000000-0000-4000-8000-000000000006','t2'),
('r5','00000000-0000-4000-8000-000000000008','t3'),
('r6','00000000-0000-4000-8000-000000000009','t3'),
('r7','00000000-0000-4000-8000-000000000011','t4'),
('r8','00000000-0000-4000-8000-000000000002','t7'),
('r9','00000000-0000-4000-8000-000000000003','t7'),
('r10','00000000-0000-4000-8000-000000000005','t8'),
('r11','00000000-0000-4000-8000-000000000006','t8'),
('r12','00000000-0000-4000-8000-000000000008','t9'),
('r13','00000000-0000-4000-8000-000000000009','t9'),
('r14','00000000-0000-4000-8000-000000000011','t10'),
('r15','00000000-0000-4000-8000-000000000003','t10'),
('r16','00000000-0000-4000-8000-000000000002','t11'),
('r17','00000000-0000-4000-8000-000000000005','t11'),
('r18','00000000-0000-4000-8000-000000000008','t12'),
('r19','00000000-0000-4000-8000-000000000006','t12'),
('r20','00000000-0000-4000-8000-000000000009','t13'),
('r21','00000000-0000-4000-8000-000000000003','t13'),
('r22','00000000-0000-4000-8000-000000000002','t14'),
('r23','00000000-0000-4000-8000-000000000011','t14'),
('r24','00000000-0000-4000-8000-000000000005','t15'),
('r25','00000000-0000-4000-8000-000000000006','t15'),
('r26','00000000-0000-4000-8000-000000000011','t16'),
('r27','00000000-0000-4000-8000-000000000008','t16'),
('r28','00000000-0000-4000-8000-000000000003','t17'),
('r29','00000000-0000-4000-8000-000000000005','t17'),
('r30','00000000-0000-4000-8000-000000000002','t18'),
('r31','00000000-0000-4000-8000-000000000009','t18'),
('r32','00000000-0000-4000-8000-000000000008','t19'),
('r33','00000000-0000-4000-8000-000000000011','t19'),
('r34','00000000-0000-4000-8000-000000000005','t20'),
('r35','00000000-0000-4000-8000-000000000006','t20'),
('r36','00000000-0000-4000-8000-000000000003','t21'),
('r37','00000000-0000-4000-8000-000000000002','t21'),
('r38','00000000-0000-4000-8000-000000000006','t22'),
('r39','00000000-0000-4000-8000-000000000009','t22'),
('r40','00000000-0000-4000-8000-000000000011','t23'),
('r41','00000000-0000-4000-8000-000000000005','t23'),
('r42','00000000-0000-4000-8000-000000000008','t24'),
('r43','00000000-0000-4000-8000-000000000009','t24'),
('r44','00000000-0000-4000-8000-000000000006','t25'),
('r45','00000000-0000-4000-8000-000000000003','t25'),
('r46','00000000-0000-4000-8000-000000000011','t26'),
('r47','00000000-0000-4000-8000-000000000002','t26'),
('r48','00000000-0000-4000-8000-000000000005','t27'),
('r49','00000000-0000-4000-8000-000000000008','t27'),
('r50','00000000-0000-4000-8000-000000000006','t28'),
('r51','00000000-0000-4000-8000-000000000009','t28'),
('r52','00000000-0000-4000-8000-000000000002','t29'),
('r53','00000000-0000-4000-8000-000000000003','t29'),
('r54','00000000-0000-4000-8000-000000000008','t30'),
('r55','00000000-0000-4000-8000-000000000011','t30'))expected(id,owner,post_id)
 join public.replies r on r.id=expected.id where r.user_id<>expected.owner::uuid or r.post_id<>expected.post_id)then raise exception 'Sample argument conflict; real arguments were not changed.';end if;
end $samples$;
-- Sample authors have no auth.users record and cannot sign in.
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000001','mayachen','Maya Chen','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t1','00000000-0000-4000-8000-000000000001','If you like someone, texting back fast isn’t desperate. It’s attractive.','Dating',now()-interval '2 hours',true,842,613)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000002','sample-jules','Jules','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r1','00000000-0000-4000-8000-000000000002','t1','agree','Exactly. Being interested should never be something you have to play cool about.',128)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000003','sample-noah','Noah','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r2','00000000-0000-4000-8000-000000000003','t1','disagree','It’s not about playing games. Some of us just don’t want to live on our phones.',96)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000004','ethanb','Ethan Brooks','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t2','00000000-0000-4000-8000-000000000004','The best part of going out for dinner is the fries you steal from someone else.','Food',now()-interval '3 hours',true,563,184)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000005','sample-amira','Amira','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r3','00000000-0000-4000-8000-000000000005','t2','agree','They taste better because I didn’t have to choose them over my own meal.',54)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000006','sample-sam','Sam','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r4','00000000-0000-4000-8000-000000000006','t2','disagree','Order your own fries. This is the hill I’m willing to die on.',41)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000007','oliviaj','Olivia James','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t3','00000000-0000-4000-8000-000000000007','A movie doesn’t need a sequel just because it was good.','Culture',now()-interval '4 hours',true,924,608)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000008','sample-leo','Leo','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r5','00000000-0000-4000-8000-000000000008','t3','agree','Let a great ending stay an ending. Some stories are complete.',85)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000009','sample-ava','Ava','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r6','00000000-0000-4000-8000-000000000009','t3','disagree','But then we wouldn’t have The Dark Knight. There’s room for a better second chapter.',72)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000010','alexr','Alex Rivera','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t4','00000000-0000-4000-8000-000000000010','Your phone was more fun before every app became a shopping app.','Tech',now()-interval '5 hours',true,424,210)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000011','sample-liv','Liv','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r7','00000000-0000-4000-8000-000000000011','t4','agree','I miss opening an app and actually seeing my friends.',28)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000012','sofial','Sofia Lane','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t5','00000000-0000-4000-8000-000000000012','Doing absolutely nothing on the weekend is a plan.','Life',now()-interval '6 hours',true,710,294)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000013','danpark','Daniel Park','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t6','00000000-0000-4000-8000-000000000013','A small concert with 100 people beats a stadium show every time.','Music',now()-interval '7 hours',true,321,287)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000001','mayachen','Maya Chen','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t7','00000000-0000-4000-8000-000000000001','If you’re still ‘seeing where it goes’ after three months, you’re keeping your options open.','Dating',now()-interval '1 hours',true,683,611)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000002','sample-jules','Jules','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r8','00000000-0000-4000-8000-000000000002','t7','agree','You don’t need a wedding date. You do need to know whether you’re building anything together.',147)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000003','sample-noah','Noah','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r9','00000000-0000-4000-8000-000000000003','t7','disagree','Three months is an arbitrary deadline. Moving slowly can be intentional, especially after a bad relationship.',139)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000007','oliviaj','Olivia James','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t8','00000000-0000-4000-8000-000000000007','Going on dates with multiple people is fine until you’ve explicitly agreed to be exclusive.','Dating',now()-interval '2 hours',true,724,809)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000005','sample-amira','Amira','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r10','00000000-0000-4000-8000-000000000005','t8','agree','Exclusivity is a conversation, not a rule one person silently decides for both of you.',186)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000006','sample-sam','Sam','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r11','00000000-0000-4000-8000-000000000006','t8','disagree','A technical loophole doesn’t make it considerate. Say you’re dating other people instead of waiting to be asked.',202)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000004','ethanb','Ethan Brooks','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t9','00000000-0000-4000-8000-000000000004','Staying close friends with an ex is a red flag.','Dating',now()-interval '3 hours',true,587,642)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000008','sample-leo','Leo','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r12','00000000-0000-4000-8000-000000000008','t9','agree','Occasional contact is one thing. Making an ex your main emotional support keeps a door open.',121)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000009','sample-ava','Ava','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r13','00000000-0000-4000-8000-000000000009','t9','disagree','Sometimes people are better friends than partners. How they handle boundaries matters more than their history.',134)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000012','sofial','Sofia Lane','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t10','00000000-0000-4000-8000-000000000012','Your partner is allowed to have close friends you find attractive.','Dating',now()-interval '4 hours',true,756,681)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000011','sample-liv','Liv','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r14','00000000-0000-4000-8000-000000000011','t10','agree','Finding someone attractive isn’t an action. If trust depends on everyone else being unattractive, it isn’t trust.',173)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000003','sample-noah','Noah','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r15','00000000-0000-4000-8000-000000000003','t10','disagree','Not every friendship is innocent just because it has that label. Discomfort can point to real boundary problems.',159)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000013','danpark','Daniel Park','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t11','00000000-0000-4000-8000-000000000013','If you invite someone on a first date, you should pay.','Dating',now()-interval '5 hours',true,534,577)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000002','sample-jules','Jules','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r16','00000000-0000-4000-8000-000000000002','t11','agree','You picked the place and the budget. Paying is part of hosting, regardless of gender.',114)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000005','sample-amira','Amira','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r17','00000000-0000-4000-8000-000000000005','t11','disagree','Both people are choosing to be there. Splitting removes the expectation that anyone owes anything afterward.',127)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000010','alexr','Alex Rivera','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t12','00000000-0000-4000-8000-000000000010','Checking your partner’s phone is a bigger betrayal than flirting with someone else.','Dating',now()-interval '6 hours',true,698,833)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000008','sample-leo','Leo','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r18','00000000-0000-4000-8000-000000000008','t12','agree','Secretly searching someone’s private conversations is a deliberate violation, including the privacy of their friends.',164)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000006','sample-sam','Sam','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r19','00000000-0000-4000-8000-000000000006','t12','disagree','Both can break trust. But pursuing someone outside the relationship isn’t the smaller betrayal just because no phone was opened.',193)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000007','oliviaj','Olivia James','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t13','00000000-0000-4000-8000-000000000007','You can love someone and still leave because they don’t make enough money.','Dating',now()-interval '7 hours',true,873,921)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000009','sample-ava','Ava','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r20','00000000-0000-4000-8000-000000000009','t13','agree','Love doesn’t erase incompatible plans for housing, children or financial responsibility. Leaving isn’t always a judgment of their worth.',212)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000003','sample-noah','Noah','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r21','00000000-0000-4000-8000-000000000003','t13','disagree','Income can change overnight. If a good partner becomes replaceable when their salary drops, what exactly was the commitment?',229)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000001','mayachen','Maya Chen','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t14','00000000-0000-4000-8000-000000000001','A ‘work spouse’ is emotional cheating with better branding.','Dating',now()-interval '8 hours',true,671,626)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000002','sample-jules','Jules','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r22','00000000-0000-4000-8000-000000000002','t14','agree','If the joke comes with private intimacy you hide from your actual partner, the cute nickname isn’t the issue.',145)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000011','sample-liv','Liv','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r23','00000000-0000-4000-8000-000000000011','t14','disagree','Sometimes it just means the person who gets you through a terrible shift. Closeness outside a relationship isn’t automatically cheating.',132)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000012','sofial','Sofia Lane','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t15','00000000-0000-4000-8000-000000000012','Couples who share all their passwords don’t trust each other more. They just have less privacy.','Dating',now()-interval '9 hours',true,488,537)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000005','sample-amira','Amira','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r24','00000000-0000-4000-8000-000000000005','t15','agree','Being together shouldn’t mean handing over every private thought or every conversation a friend trusted you with.',106)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000006','sample-sam','Sam','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r25','00000000-0000-4000-8000-000000000006','t15','disagree','Sharing access voluntarily can be practical and comfortable. The problem is demanding it, not having it.',119)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000010','alexr','Alex Rivera','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t16','00000000-0000-4000-8000-000000000010','Abortion should be legal in the first trimester, even when the reason is simply not wanting to become a parent.','Culture',now()-interval '2 hours',true,936,884)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000011','sample-liv','Liv','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r26','00000000-0000-4000-8000-000000000011','t16','agree','I don’t think someone should have to prove a tragedy to decide whether to continue a pregnancy. That decision should remain theirs.',218)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000008','sample-leo','Leo','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r27','00000000-0000-4000-8000-000000000008','t16','disagree','I see the developing life as having moral value too. Not wanting parenthood doesn’t, for me, settle whether ending a pregnancy is justified.',207)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000004','ethanb','Ethan Brooks','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t17','00000000-0000-4000-8000-000000000004','Respecting a religion does not mean its beliefs should be protected from criticism.','Culture',now()-interval '3 hours',true,809,713)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000003','sample-noah','Noah','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r28','00000000-0000-4000-8000-000000000003','t17','agree','People deserve dignity and freedom to worship. Ideas still need to be open to questions, especially when they influence public rules.',178)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000005','sample-amira','Amira','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r29','00000000-0000-4000-8000-000000000005','t17','disagree','Criticism is sometimes used as cover for humiliating believers. Respect should include limits on how sacred beliefs are treated.',163)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000012','sofial','Sofia Lane','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t18','00000000-0000-4000-8000-000000000012','The internet should let a public figure move on after a sincere apology, even if some people never forgive them.','Culture',now()-interval '4 hours',true,644,706)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000002','sample-jules','Jules','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r30','00000000-0000-4000-8000-000000000002','t18','agree','If change never counts, accountability becomes a permanent sentence. People can stop supporting them without demanding everyone else does.',152)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000009','sample-ava','Ava','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r31','00000000-0000-4000-8000-000000000009','t18','disagree','Who decides the apology is sincere? Returning to fame can happen long before the people harmed get any repair.',168)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000007','oliviaj','Olivia James','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t19','00000000-0000-4000-8000-000000000007','You can enjoy someone’s art without defending the person who made it.','Culture',now()-interval '5 hours',true,732,785)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000008','sample-leo','Leo','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r32','00000000-0000-4000-8000-000000000008','t19','agree','A song can mean something to you that has nothing to do with its creator. Enjoying it isn’t endorsing their behavior.',184)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000011','sample-liv','Liv','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r33','00000000-0000-4000-8000-000000000011','t19','disagree','When your streams and purchases fund their career, the separation isn’t only an idea. Your support still has a material effect.',197)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000001','mayachen','Maya Chen','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t20','00000000-0000-4000-8000-000000000001','Parents should not post their children on public social media before they can consent.','Culture',now()-interval '6 hours',true,567,493)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000005','sample-amira','Amira','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r34','00000000-0000-4000-8000-000000000005','t20','agree','A child shouldn’t inherit a searchable public life they never chose. Family memories don’t need a public audience.',126)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000006','sample-sam','Sam','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r35','00000000-0000-4000-8000-000000000006','t20','disagree','A normal family photo isn’t the same as turning a child into content. Parents can make reasonable choices without a blanket ban.',112)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000013','danpark','Daniel Park','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t21','00000000-0000-4000-8000-000000000013','Adult children don’t owe their parents money just because they were raised by them.','Life',now()-interval '3 hours',true,812,879)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000003','sample-noah','Noah','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r36','00000000-0000-4000-8000-000000000003','t21','agree','Raising a child is a responsibility you choose, not a loan they signed. Support should come from care, not a debt collector’s logic.',194)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000002','sample-jules','Jules','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r37','00000000-0000-4000-8000-000000000002','t21','disagree','Family responsibility can go both ways. When parents sacrificed what little they had, helping them later can be an obligation worth honoring.',209)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000004','ethanb','Ethan Brooks','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t22','00000000-0000-4000-8000-000000000004','Having a child when you can’t afford basic necessities is an unfair choice to make for someone else.','Life',now()-interval '4 hours',true,709,768)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000006','sample-sam','Sam','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r38','00000000-0000-4000-8000-000000000006','t22','agree','Wanting a child doesn’t answer how that child will eat or be housed. Their needs should weigh more than an adult’s wish to be a parent.',167)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000009','sample-ava','Ava','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r39','00000000-0000-4000-8000-000000000009','t22','disagree','Financial security is fragile, and poverty shouldn’t decide who deserves a family. Better support matters more than judging individual parents.',183)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000010','alexr','Alex Rivera','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t23','00000000-0000-4000-8000-000000000010','Being a parent doesn’t automatically make your time more valuable than a coworker’s.','Life',now()-interval '5 hours',true,612,573)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000011','sample-liv','Liv','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r40','00000000-0000-4000-8000-000000000011','t23','agree','People without children still have families, health needs and lives. They shouldn’t become the default cover for everyone else.',141)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000005','sample-amira','Amira','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r41','00000000-0000-4000-8000-000000000005','t23','disagree','A dependent child’s needs aren’t just another plan. A fair workplace sometimes has to prioritize care over treating every conflict identically.',132)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000012','sofial','Sofia Lane','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t24','00000000-0000-4000-8000-000000000012','Cutting someone off without explaining why is cruel, even if you call it ‘protecting your peace’.','Life',now()-interval '6 hours',true,631,692)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000008','sample-leo','Leo','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r42','00000000-0000-4000-8000-000000000008','t24','agree','Outside an unsafe situation, people deserve a chance to understand what happened. Silence can be punishment disguised as a boundary.',146)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000009','sample-ava','Ava','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r43','00000000-0000-4000-8000-000000000009','t24','disagree','An explanation can become another exhausting argument. You don’t always owe access to someone who repeatedly ignores your limits.',161)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000013','danpark','Daniel Park','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t25','00000000-0000-4000-8000-000000000013','Using AI to write your essay is no more dishonest than paying a tutor to help you write it.','Tech',now()-interval '2 hours',true,778,842)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000006','sample-sam','Sam','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r44','00000000-0000-4000-8000-000000000006','t25','agree','We already accept help with structure, wording and research. Be transparent about the tool and judge whether the student understands the work.',191)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000003','sample-noah','Noah','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r45','00000000-0000-4000-8000-000000000003','t25','disagree','A tutor should help you develop your own thinking. Handing in a generated essay can replace the exact skill the assignment is meant to assess.',207)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000010','alexr','Alex Rivera','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t26','00000000-0000-4000-8000-000000000010','Anonymous accounts make online discussion more honest, even if they also make it uglier.','Tech',now()-interval '3 hours',true,549,604)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000011','sample-liv','Liv','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r46','00000000-0000-4000-8000-000000000011','t26','agree','People can discuss work, religion or relationships without risking their job or family. Requiring a real name silences more than trolls.',124)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000002','sample-jules','Jules','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r47','00000000-0000-4000-8000-000000000002','t26','disagree','No consequences also means more lies and cruelty. Saying something you’d never stand behind isn’t always honesty.',138)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000001','mayachen','Maya Chen','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t27','00000000-0000-4000-8000-000000000001','Dating apps should have to show you how their matching algorithms rank you.','Tech',now()-interval '4 hours',true,678,721)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000005','sample-amira','Amira','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r48','00000000-0000-4000-8000-000000000005','t27','agree','If a hidden score affects who ever sees your profile, you deserve to know what you’re being judged on.',153)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000008','sample-leo','Leo','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r49','00000000-0000-4000-8000-000000000008','t27','disagree','Making a dating score visible would turn insecurity into a leaderboard and encourage people to game the system.',166)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000004','ethanb','Ethan Brooks','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t28','00000000-0000-4000-8000-000000000004','Adults who refuse to try any unfamiliar food are exhausting to travel with.','Food',now()-interval '2 hours',true,432,481)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000006','sample-sam','Sam','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r50','00000000-0000-4000-8000-000000000006','t28','agree','If every meal has to work around one person’s refusal to try anything, everyone else loses part of the trip.',97)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000009','sample-ava','Ava','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r51','00000000-0000-4000-8000-000000000009','t28','disagree','Food can involve sensory issues, allergies or religious limits you don’t know about. Separate meals beat pressuring someone to eat.',108)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000007','oliviaj','Olivia James','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t29','00000000-0000-4000-8000-000000000007','Restaurants should ban filming other diners, even if it ruins your content.','Food',now()-interval '3 hours',true,513,468)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000002','sample-jules','Jules','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r52','00000000-0000-4000-8000-000000000002','t29','agree','Paying for dinner shouldn’t mean becoming an extra in a stranger’s video. Ask permission or keep the camera on your own table.',116)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000003','sample-noah','Noah','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r53','00000000-0000-4000-8000-000000000003','t29','disagree','A person briefly in the background isn’t the same as someone being targeted. Ban intrusive filming, not every shot with another diner in it.',103)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample) values('00000000-0000-4000-8000-000000000013','danpark','Daniel Park','Sample profile',true) on conflict do nothing;
insert into public.posts(id,user_id,text,category,created_at,reviewed,base_a,base_d)values('t30','00000000-0000-4000-8000-000000000013','If you need a backing track for every chorus, you’re selling a show, not a live performance.','Music',now()-interval '4 hours',true,689,744)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000008','sample-leo','Leo','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r54','00000000-0000-4000-8000-000000000008','t30','agree','I bought a ticket to hear you sing, including the imperfect parts. A recording doing the hardest lines feels like a different product.',157)on conflict do nothing;
insert into public.profiles(id,handle,name,bio,sample)values('00000000-0000-4000-8000-000000000011','sample-liv','Liv','Sample profile',true)on conflict do nothing;
insert into public.replies(id,user_id,post_id,side,text,base_likes)values('r55','00000000-0000-4000-8000-000000000011','t30','disagree','Choreography, production and crowd energy are live skills too. A concert can be worth it without pretending it’s an acoustic vocal exam.',174)on conflict do nothing;
